import "server-only";
import { createHash } from "node:crypto";
import type { BusinessBillingDraft } from "@prisma/client";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { businessEnabled, lockBusinessTenant, reconcileAbandonedBusinessReservations } from "@/lib/business-integrations/ledger";
import { billingDraftBlockers, billingPeriodBounds, BusinessBillingError, checkedBillingUsage, validBillingPaymentReference } from "@/lib/business-integrations/billing-contract";

export const businessBillingDraftsEnabled = () => businessEnabled() && env.B2B_BILLING_DRAFTS_ENABLED === "true";

export async function businessBillingSchemaReady() {
  try {
    const [row] = await prisma.$queryRaw<{ ready: boolean }[]>`SELECT
      to_regclass('public."BusinessBillingDraft"') IS NOT NULL
      AND (SELECT count(*) FROM pg_constraint WHERE conrelid=to_regclass('public."BusinessBillingDraft"') AND conname IN
        ('BusinessBillingDraft_tenant_owner_fkey','BusinessBillingDraft_month_fkey','BusinessBillingDraft_payment_owner_fkey',
         'BusinessBillingDraft_period_check','BusinessBillingDraft_status_check','BusinessBillingDraft_currency_check',
         'BusinessBillingDraft_units_check','BusinessBillingDraft_amount_check','BusinessBillingDraft_hash_check','BusinessBillingDraft_reference_check')) = 10
      AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public."BusinessBillingDraft"') AND conname='BusinessBillingDraft_payment_owner_fkey' AND condeferrable AND condeferred)
      AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('public."BusinessBillingDraft"') AND tgname='BusinessBillingDraft_immutable' AND tgenabled <> 'D') AS ready`;
    return row?.ready === true;
  } catch { return false; }
}

export function billingDraftView(draft: BusinessBillingDraft) {
  return {
    id: draft.id, tenantId: draft.tenantId, period: draft.period, reference: draft.reference,
    status: "DRAFT_BLOCKED" as const, tenantDisplayName: draft.tenantDisplayName,
    contractReference: draft.contractReference, currency: draft.currency,
    attemptedUnits: draft.attemptedUnits, completedUnits: draft.completedUnits, failedUnits: draft.failedUnits,
    usageCallCount: draft.usageCallCount, unitPricePaise: draft.unitPricePaise,
    subtotalPaise: draft.subtotalPaise.toString(), taxAmountPaise: null, totalPaise: null,
    snapshotHash: draft.snapshotHash, linkedPaymentId: draft.linkedPaymentId,
    blockers: billingDraftBlockers, issuedInvoice: false, collectionEnabled: false,
    referenceOnly: true, createdAt: draft.createdAt.toISOString()
  };
}

export async function ownedBillingDrafts(ownerUserId: string, tenantId: string) {
  const tenant = await prisma.businessTenant.findFirst({ where: { id: tenantId, ownerUserId }, select: { id: true } });
  if (!tenant) throw new BusinessBillingError("NOT_FOUND", 404);
  return (await prisma.businessBillingDraft.findMany({ where: { tenantId, ownerUserId }, orderBy: { period: "desc" }, take: 120 })).map(billingDraftView);
}

export async function prepareBusinessBillingDraft(ownerUserId: string, input: { tenantId: string; period: string }, now?: Date) {
  if (!businessBillingDraftsEnabled()) throw new BusinessBillingError("UNAVAILABLE", 503);
  const bounds = billingPeriodBounds(input.period);
  const requestedAt = now ?? new Date();
  if (!bounds || !Number.isFinite(requestedAt.getTime()) || bounds.end > requestedAt) throw new BusinessBillingError("PERIOD_OPEN");
  return prisma.$transaction(async tx => {
    // Same lock used by quota reservation, completion and tenant revocation.
    await lockBusinessTenant(tx, input.tenantId);
    const tenant = await tx.businessTenant.findFirst({ where: { id: input.tenantId, ownerUserId } });
    if (!tenant) throw new BusinessBillingError("NOT_FOUND", 404);
    if (tenant.status !== "ACTIVE" || tenant.contractExpiresAt <= (now ?? new Date())) throw new BusinessBillingError("INACTIVE_TENANT");
    const existing = await tx.businessBillingDraft.findUnique({ where: { tenantId_period: input } });
    if (existing) return { created: false, draft: billingDraftView(existing) };
    // Keep newly reserved calls unsettled; recover only genuinely abandoned
    // calls using the same deadline and lock as final delivery.
    await reconcileAbandonedBusinessReservations(tx, tenant.id, input.period, now ?? new Date());
    const usage = await tx.businessUsageMonth.findUnique({ where: { tenantId_period: input } });
    if (!usage) throw new BusinessBillingError("NOT_FOUND", 404);
    const grouped = await tx.businessUsageCall.groupBy({ by: ["state"], where: input, _sum: { units: true }, _count: { _all: true } });
    const totals = checkedBillingUsage(usage, grouped.map(row => ({ state: row.state, units: row._sum.units ?? 0, calls: row._count._all })));
    const snapshot = {
      version: 1, tenantId: tenant.id, ownerUserId, period: input.period,
      tenantDisplayName: tenant.displayName, contractReference: tenant.contractReference, currency: "INR",
      attemptedUnits: usage.attemptedUnits, completedUnits: usage.completedUnits, failedUnits: usage.failedUnits,
      usageCallCount: totals.usageCallCount, unitPricePaise: usage.unitPricePaise, subtotalPaise: totals.subtotalPaise.toString()
    };
    const digest = createHash("sha256").update(JSON.stringify(snapshot)).digest("hex");
    const reference = "B2B-DRAFT-" + input.period + "-" + createHash("sha256").update(tenant.id + ":" + input.period).digest("hex");
    const draft = await tx.businessBillingDraft.create({ data: {
      tenantId: tenant.id, ownerUserId, period: input.period, reference, tenantDisplayName: tenant.displayName,
      contractReference: tenant.contractReference, currency: "INR", attemptedUnits: usage.attemptedUnits,
      completedUnits: usage.completedUnits, failedUnits: usage.failedUnits, usageCallCount: totals.usageCallCount,
      unitPricePaise: usage.unitPricePaise, subtotalPaise: totals.subtotalPaise, snapshotHash: digest
    } });
    return { created: true, draft: billingDraftView(draft) };
  });
}

/** Owner-admin-only route calls this after enforcing the existing owner policy.
 * It records an explicitly tagged existing payment reference; it never writes
 * Payment, Invoice, Subscription, entitlement, provider or email state. */
export async function linkBusinessBillingReference(adminId: string, input: { draftId: string; paymentId: string }, now?: Date) {
  if (!businessBillingDraftsEnabled()) throw new BusinessBillingError("UNAVAILABLE", 503);
  const initial = await prisma.businessBillingDraft.findUnique({ where: { id: input.draftId }, select: { tenantId: true } });
  if (!initial) throw new BusinessBillingError("NOT_FOUND", 404);
  return prisma.$transaction(async tx => {
    await lockBusinessTenant(tx, initial.tenantId);
    const draft = await tx.businessBillingDraft.findUnique({ where: { id: input.draftId }, include: { tenant: true } });
    if (!draft) throw new BusinessBillingError("NOT_FOUND", 404);
    if (draft.tenant.status !== "ACTIVE" || draft.tenant.contractExpiresAt <= (now ?? new Date())) throw new BusinessBillingError("INACTIVE_TENANT");
    if (draft.linkedPaymentId && draft.linkedPaymentId !== input.paymentId) throw new BusinessBillingError("REFERENCE_CONFLICT");
    const payment = await tx.payment.findUnique({ where: { id: input.paymentId }, include: { subscription: true, invoice: true } });
    if (!payment || !validBillingPaymentReference(draft, payment)) throw new BusinessBillingError("INVALID_REFERENCE", 422);
    if (draft.linkedPaymentId === payment.id) return billingDraftView(draft);
    const updated = await tx.businessBillingDraft.update({ where: { id: draft.id }, data: { linkedPaymentId: payment.id } });
    await tx.adminActionLog.create({ data: { adminId, action: "business.billing.reference_linked", targetType: "BusinessBillingDraft", targetId: draft.id, metadata: { paymentId: payment.id, referenceOnly: true, commercialApproval: false, collectionEnabled: false } } });
    return billingDraftView(updated);
  });
}
