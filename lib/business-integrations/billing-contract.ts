import { z } from "zod";

export const billingDraftBlockers = [
  "COMMERCIAL_TERMS_UNAPPROVED",
  "TAX_CONFIGURATION_UNAPPROVED",
  "COLLECTION_DISABLED"
] as const;

export function billingPeriodBounds(period: string) {
  if (period.length !== 7 || !/^(?:19|20)\d{2}-(?:0[1-9]|1[0-2])$/.test(period)) return null;
  const [year, month] = period.split("-").map(Number);
  return { start: new Date(Date.UTC(year, month - 1, 1)), end: new Date(Date.UTC(year, month, 1)) };
}

export const createBillingDraftSchema = z.object({
  tenantId: z.string().min(1).max(100),
  period: z.string().refine(value => billingPeriodBounds(value) !== null)
}).strict();

// Subscription and invoice IDs are always read through Payment's existing
// relations, never independently accepted from a caller.
export const linkBillingReferenceSchema = z.object({
  draftId: z.string().min(1).max(100),
  paymentId: z.string().min(1).max(100)
}).strict();

const exactAmountDigits = /^\d{1,16}$(?![\s\S])/;
export const billingDraftViewSchema = z.object({
  id: z.string().min(1), tenantId: z.string().min(1), period: z.string().refine(value => billingPeriodBounds(value) !== null),
  reference: z.string().length(82).regex(/^B2B-DRAFT-(?:19|20)\d{2}-(?:0[1-9]|1[0-2])-[a-f0-9]{64}$/),
  status: z.literal("DRAFT_BLOCKED"), tenantDisplayName: z.string(), contractReference: z.string(), currency: z.literal("INR"),
  attemptedUnits: z.number().int().min(0).max(1_000_000), completedUnits: z.number().int().min(0).max(1_000_000),
  failedUnits: z.number().int().min(0).max(1_000_000), usageCallCount: z.number().int().min(0).max(1_000_000),
  unitPricePaise: z.number().int().min(0).max(100_000), subtotalPaise: z.string().regex(exactAmountDigits),
  taxAmountPaise: z.null(), totalPaise: z.null(), snapshotHash: z.string().length(64).regex(/^[a-f0-9]{64}$/),
  linkedPaymentId: z.string().min(1).nullable(), blockers: z.array(z.enum(billingDraftBlockers)).length(3),
  issuedInvoice: z.literal(false), collectionEnabled: z.literal(false), referenceOnly: z.literal(true),
  createdAt: z.string().datetime()
}).refine(value => exactAmountDigits.test(value.subtotalPaise) && Number.isSafeInteger(value.completedUnits) && Number.isSafeInteger(value.unitPricePaise) && value.completedUnits + value.failedUnits === value.attemptedUnits &&
  value.usageCallCount <= value.attemptedUnits && BigInt(value.subtotalPaise) === BigInt(value.completedUnits) * BigInt(value.unitPricePaise) &&
  billingDraftBlockers.every(blocker => value.blockers.includes(blocker)));
export type BillingDraftView = z.infer<typeof billingDraftViewSchema>;

export type BillingErrorCode = "UNAVAILABLE" | "NOT_FOUND" | "INACTIVE_TENANT" | "PERIOD_OPEN" | "USAGE_UNSETTLED" | "USAGE_MISMATCH" | "INVALID_REFERENCE" | "REFERENCE_CONFLICT";
export class BusinessBillingError extends Error {
  constructor(public readonly code: BillingErrorCode, public readonly status = 409) { super(code); }
}

export type BillingUsage = {
  attemptedUnits: number; completedUnits: number; failedUnits: number; unitPricePaise: number;
};
export type BillingCallSummary = { state: string; units: number; calls: number };

export function checkedBillingUsage(month: BillingUsage, groups: BillingCallSummary[]) {
  const values = [month.attemptedUnits, month.completedUnits, month.failedUnits, month.unitPricePaise];
  if (values.some(value => !Number.isSafeInteger(value) || value < 0) || month.attemptedUnits > 1_000_000 || month.unitPricePaise > 100_000) {
    throw new BusinessBillingError("USAGE_MISMATCH");
  }
  let completed = 0, failed = 0, reserved = 0, calls = 0;
  for (const group of groups) {
    if (!Number.isSafeInteger(group.units) || !Number.isSafeInteger(group.calls) || group.units < 0 || group.calls < 0 || group.units > 2 * group.calls || group.units < group.calls) throw new BusinessBillingError("USAGE_MISMATCH");
    if (group.state === "COMPLETED") completed += group.units;
    else if (group.state === "FAILED") failed += group.units;
    else if (group.state === "RESERVED") reserved += group.units;
    else throw new BusinessBillingError("USAGE_MISMATCH");
    calls += group.calls;
  }
  if (reserved) throw new BusinessBillingError("USAGE_UNSETTLED");
  if (completed !== month.completedUnits || failed !== month.failedUnits || completed + failed !== month.attemptedUnits || !Number.isSafeInteger(calls)) throw new BusinessBillingError("USAGE_MISMATCH");
  const subtotalPaise = BigInt(completed) * BigInt(month.unitPricePaise);
  if (subtotalPaise > BigInt(Number.MAX_SAFE_INTEGER)) throw new BusinessBillingError("USAGE_MISMATCH");
  return { subtotalPaise, usageCallCount: calls };
}

type ReferenceDraft = { id: string; tenantId: string; ownerUserId: string; period: string; currency: string; subtotalPaise: bigint };
type ReferencePayment = {
  userId: string; purpose: string; provider: string; status: string; currency: string; amount: { toString(): string }; metadata: unknown;
  subscriptionId: string | null;
  subscription: { id: string; userId: string; provider: string } | null;
  invoice: { paymentId: string; userId: string } | null;
  id: string;
};

/** Validate a future collection adapter's explicit association only. This does
 * not approve commercial terms, tax, payment capture, or business invoicing. */
export function validBillingPaymentReference(draft: ReferenceDraft, payment: ReferencePayment) {
  const metadata = payment.metadata;
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return false;
  const ref = metadata as Record<string, unknown>;
  if (payment.userId !== draft.ownerUserId || payment.currency !== draft.currency || payment.purpose !== "SUBSCRIPTION" || !["PENDING", "PAID"].includes(payment.status) ||
      ref.businessBillingDraftId !== draft.id || ref.businessTenantId !== draft.tenantId || ref.businessUsagePeriod !== draft.period || ref.businessSubtotalPaise !== draft.subtotalPaise.toString()) return false;
  const amount = payment.amount.toString();
  if (!/^\d{1,12}(?:\.\d{1,2})?$(?![\s\S])/.test(amount)) return false;
  const [whole, fractional = ""] = amount.split(".");
  const amountPaise = BigInt(whole) * 100n + BigInt(fractional.padEnd(2, "0"));
  // This draft-only bridge can associate an exact subtotal reference. An
  // approved tax/credit-aware collection adapter must handle any other total.
  if (amountPaise > BigInt(Number.MAX_SAFE_INTEGER) || amountPaise !== draft.subtotalPaise) return false;
  if (payment.subscriptionId && (!payment.subscription || payment.subscription.id !== payment.subscriptionId || payment.subscription.userId !== draft.ownerUserId || payment.subscription.provider !== payment.provider)) return false;
  if (!payment.subscriptionId && payment.subscription) return false;
  if (payment.invoice && (payment.invoice.userId !== draft.ownerUserId || payment.invoice.paymentId !== payment.id)) return false;
  return true;
}
