# R30 — private monthly usage drafts and guarded reference bridge

## Scope and acceptance status

This engineering slice continues from `a224f03b78c94ea5ae83ae9009b07c8e49e67547` in an isolated worktree. It connects the existing tenant usage ledger to a reproducible monthly billing draft. It does not complete original requirement R30: invoice issuance, a tenant-bound recurring subscription lifecycle, collection, settlement and real partner acceptance remain open.

`B2B_INTEGRATION_ENABLED` and the new `B2B_BILLING_DRAFTS_ENABLED` must both be true to prepare or link a draft. Both default false. No production flag, contract, provider, database, invoice or payment was changed during implementation.

## Implemented behavior

- The existing business workspace contains the draft section only when its dedicated gate is enabled. English, Hindi and Hinglish cover preparation, blocked state, review, errors and JSON download. A closed UTC usage month is selected explicitly.
- `POST /api/business-workspace/billing` requires the existing authenticated customer, normal CSRF protection, rate quota, reviewed database schema and ownership of the tenant. Only `tenantId` and `period` are accepted; callers cannot supply money, owner, invoice, status or tax fields.
- Preparation takes the same tenant advisory lock as quota reservation, calculation completion and revocation. It rechecks active status and contract expiry after acquiring that lock. Open/future months, missing source months, unfinished requests and inconsistent completed/failed counts are refused.
- The immutable source is the existing `BusinessUsageMonth.unitPricePaise` snapshot, not a later tenant rate. Only completed units contribute to the subtotal. Failed attempts remain visible and unbilled. The supported admitted maximum of 1,000,000 units at 100,000 paise is represented exactly as a `BIGINT`; the API transports the subtotal as a decimal string.
- The tenant/month natural key and deterministic draft reference make concurrent creation and retry idempotent. A SHA-256 digest covers the versioned snapshot. Later rate/name edits do not rewrite an existing draft.
- `GET /api/business-workspace/billing?tenantId=…` returns only the owner's private history. Revoked/expired tenants retain that history but cannot prepare or attach new references. As with the existing workspace GET, historical owner reads remain available when either admission flag is disabled, with `enabled:false`; POST and reference PATCH fail closed. The workspace hides the new section when its dedicated flag is off. This is an intentional history/read contract, not authorization to create new drafts. Successful responses use `Cache-Control: private, no-store`.
- Drafts are always `DRAFT_BLOCKED`, with `COMMERCIAL_TERMS_UNAPPROVED`, `TAX_CONFIGURATION_UNAPPROVED` and `COLLECTION_DISABLED`. `taxAmountPaise` and `totalPaise` are null; `issuedInvoice` and `collectionEnabled` are false. JSON downloads retain these facts and their disclosure. A usage subtotal does not imply a payable balance or zero tax.
- The actual client validates the confirmed response, ownership, period, arithmetic and blocked-state fields. Missing/malformed receipts cannot show success. A duplicate submit is locked, and an older refresh cannot overwrite a newer confirmed draft.

## Existing payment reference bridge

`PATCH /api/admin/business-integrations/billing` uses the same owner-admin policy as the existing B2B administration route. Its only inputs are `draftId` and `paymentId`. Existing cookie CSRF protection remains in force.

An eligible existing `Payment` must belong to the tenant owner, use the draft currency and subscription purpose, have status `PENDING` or `PAID`, and have an exact decimal amount equal to the immutable usage subtotal in paise. Initial failed, refunded, bypass and free references are rejected, as are lower/higher amounts. It must also carry these exact association fields in metadata:

```json
{
  "businessBillingDraftId": "<existing draft id>",
  "businessTenantId": "<owned tenant id>",
  "businessUsagePeriod": "<closed UTC YYYY-MM>",
  "businessSubtotalPaise": "<immutable usage subtotal string>"
}
```

Any subscription and invoice are read through that Payment's existing relations. Foreign owners, a different payment relationship or a different subscription provider are rejected. The caller cannot independently substitute an invoice or subscription ID. Untagged consumer/report payments are rejected. Reference binding is idempotent, audited once and cannot be replaced or cleared.

This endpoint **does not create or alter** Payment, Subscription, Invoice, entitlement, email or provider state. It does not mark a payment captured or certify a linked invoice. Exact-subtotal matching does not establish zero tax or a payable total: both tax and payable total remain unknown/null. A future tax-inclusive, discounted or credit-adjusted collection amount requires an approved reconciliation adapter; this bridge rejects that amount instead of guessing its treatment.

An existing linked Payment can later change state through its existing lifecycle; the draft remains a blocked historical association and never inherits capture, refund or settlement claims. Replacement attempts, renewal and financial reconciliation are deliberately outside this immutable single-reference slice. The UI and JSON never infer paid state from a linked reference. No current payment route creates those B2B metadata fields, and this change does not repurpose consumer plan prices as business contract prices.

## Additive database change

`deploy/sql/20261129-business-billing-drafts.sql` adds `BusinessBillingDraft`, owner-composite uniqueness on the existing tenant/payment records, three foreign keys, seven checks, natural-key uniqueness and the immutable-update trigger. Snapshot values, blocked status and the null tax/total cannot change. A linked payment cannot be deleted independently.

The 29-Nov combined PostgreSQL 17.12 rehearsal found that a fresh Prisma-created draft table lacked the seven custom checks and deferred payment-owner reference: the former migration only installed those inline when creating a previously absent table. The reviewed migration now adds missing checks without changing existing rows and sets the existing named ownership reference to `DEFERRABLE INITIALLY DEFERRED`. It has bounded lock/statement timeouts. Both production-structure upgrade and fresh-schema application now retain all invariants after two applications; invalid existing data causes transaction rollback instead of silent data repair. The CI migration check must exercise the existing fresh table before any missing-table path.

The payment-owner foreign key is `DEFERRABLE INITIALLY DEFERRED`: account deletion already cascades through separate tenant and payment paths, so the ownership check runs at transaction completion. A direct payment deletion still fails. The database rehearsal tests both behaviors. Prisma does not represent this deferred constraint or the check/trigger guards; the reviewed SQL is required, and the route's readiness check verifies those guards before use.

The migration rehearsal runs the actual SQL twice against a disposable local PostgreSQL database. It also verifies that the foreign-key deferral is present. No production migration was run. Normal deployment review must apply this SQL before enabling the draft gate. Leaving the gate false preserves the existing workspace.

## Verification commands and evidence

The isolated local rehearsal uses PostgreSQL 16.16 and the exact baseline schema from the commit above. Only synthetic users, contracts, usage and explicitly labelled payment/invoice reference fixtures are created; no network transport is permitted in the runtime suite. A synthetic foreign-owned invoice is used only to prove that the bridge rejects that relationship.

```bash
node scripts/qa-business-billing-contract.mjs
node scripts/qa-business-billing-migration.mjs
node scripts/qa-business-billing-runtime.mjs
node scripts/qa-business-billing-ui.mjs
node scripts/qa-business-workspace-ui.mjs
npm run typecheck
```

The migration and runtime scripts require `CI=true`, `EMAIL_PROVIDER=disabled` for runtime, and a PostgreSQL URL on localhost/127.0.0.1 port 5432 with database `naksharix` or `naksharix_r30` and user `postgres`. They reject production mode and other database targets. They are added to the existing disposable database CI job; the component suite is added to the existing business browser job. The contract suite is part of `qa:all`.

Evidence is recorded under `recovery-20261129/r30-evidence/` in the parent recovery workspace: `contract.log`, `migration.log`, `runtime-results.json`, `ui-results.json`, `workspace-ui.log`, `typecheck.log`, `lint.log` and `environment.json`. Final check counts belong to the commit handoff and must match these receipts. Component tests use the actual client component, validation and locale provider with isolated transport and a basic button primitive; they are not a full production/browser or independent native-language acceptance.

## Smallest remaining decision packet for full R30

1. Select the contractual collection model for each tenant: prepaid credits, postpaid usage, fixed recurring base with usage add-ons, or another explicitly specified arrangement. Supply the approved contract/rate reference and rules for corrections, rounding, disputed usage, late completion, cancellations and refunds. The existing completed-unit rate is reused; no new rate is invented here.
2. Identify the authorized billing entity and approver, customer invoice identity, currency/jurisdiction, approved tax treatment and legal invoice numbering/issuance policy. No tax rate or authority to issue invoices is inferred from the consumer invoice model.
3. Identify the authorized merchant account and intended provider product/mandate, test-mode credentials through the existing secret mechanism, consent/renewal rules, webhook event contract and reconciliation/settlement source. Supply a permitted test customer and the official acceptance inbox when that flow is ready.

After those choices, the remaining engineering work is concrete: implement the tenant-bound subscription/mandate and collection adapter, an approved invoice-issuance path, renewal/failure/cancellation/refund handling, and settlement reconciliation. Qualify those flows with synthetic and authorized merchant tests before any commercial activation. A passed draft suite is not evidence of recurring collection, legal invoicing or partner acceptance.
