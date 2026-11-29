-- Additive R30 engineering slice. Internal drafts only; no invoice issuance,
-- tax approval, collection, entitlement or provider mutation is introduced.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
CREATE UNIQUE INDEX IF NOT EXISTS "BusinessTenant_id_ownerUserId_key" ON public."BusinessTenant"("id","ownerUserId");
CREATE UNIQUE INDEX IF NOT EXISTS "Payment_id_userId_key" ON public."Payment"("id","userId");
CREATE TABLE IF NOT EXISTS public."BusinessBillingDraft" (
  "id" TEXT PRIMARY KEY,
  "tenantId" TEXT NOT NULL,
  "ownerUserId" TEXT NOT NULL,
  "period" TEXT NOT NULL,
  "reference" TEXT NOT NULL UNIQUE,
  "status" TEXT NOT NULL DEFAULT 'DRAFT_BLOCKED',
  "tenantDisplayName" TEXT NOT NULL,
  "contractReference" TEXT NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "attemptedUnits" INTEGER NOT NULL,
  "completedUnits" INTEGER NOT NULL,
  "failedUnits" INTEGER NOT NULL,
  "usageCallCount" INTEGER NOT NULL,
  "unitPricePaise" INTEGER NOT NULL,
  "subtotalPaise" BIGINT NOT NULL,
  "taxAmountPaise" BIGINT,
  "totalPaise" BIGINT,
  "snapshotHash" TEXT NOT NULL,
  "linkedPaymentId" TEXT UNIQUE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BusinessBillingDraft_tenant_owner_fkey" FOREIGN KEY ("tenantId","ownerUserId") REFERENCES public."BusinessTenant"("id","ownerUserId") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "BusinessBillingDraft_month_fkey" FOREIGN KEY ("tenantId","period") REFERENCES public."BusinessUsageMonth"("tenantId","period") ON DELETE CASCADE ON UPDATE CASCADE,
  -- Defer this cross-cascade check until transaction completion: deleting the
  -- account already cascades its tenant/drafts and payments by separate paths.
  -- Deleting a linked payment alone still fails and preserves the draft.
  CONSTRAINT "BusinessBillingDraft_payment_owner_fkey" FOREIGN KEY ("linkedPaymentId","ownerUserId") REFERENCES public."Payment"("id","userId") ON DELETE NO ACTION ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT "BusinessBillingDraft_period_check" CHECK ("period" ~ '^(19|20)[0-9]{2}-(0[1-9]|1[0-2])$'),
  CONSTRAINT "BusinessBillingDraft_status_check" CHECK ("status" = 'DRAFT_BLOCKED' AND "taxAmountPaise" IS NULL AND "totalPaise" IS NULL),
  CONSTRAINT "BusinessBillingDraft_currency_check" CHECK ("currency" = 'INR'),
  CONSTRAINT "BusinessBillingDraft_units_check" CHECK ("attemptedUnits" BETWEEN 0 AND 1000000 AND "completedUnits" >= 0 AND "failedUnits" >= 0 AND "completedUnits" + "failedUnits" = "attemptedUnits" AND "usageCallCount" BETWEEN 0 AND "attemptedUnits"),
  CONSTRAINT "BusinessBillingDraft_amount_check" CHECK ("unitPricePaise" BETWEEN 0 AND 100000 AND "subtotalPaise" BETWEEN 0 AND 9007199254740991 AND "subtotalPaise" = "completedUnits"::BIGINT * "unitPricePaise"::BIGINT),
  CONSTRAINT "BusinessBillingDraft_hash_check" CHECK ("snapshotHash" ~ '^[a-f0-9]{64}$'),
  CONSTRAINT "BusinessBillingDraft_reference_check" CHECK ("reference" ~ '^B2B-DRAFT-(19|20)[0-9]{2}-(0[1-9]|1[0-2])-[a-f0-9]{64}$'),
  UNIQUE ("tenantId","period")
);
-- Prisma creates the structural table and named foreign keys, but it cannot
-- express these CHECKs or the deferred cross-cascade ownership reference.
-- Install the same reviewed invariants for both an upgrade and a fresh schema.
-- Existing rows must satisfy every constraint; never rewrite or delete them.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public."BusinessBillingDraft"'::regclass AND conname='BusinessBillingDraft_period_check') THEN
    ALTER TABLE public."BusinessBillingDraft" ADD CONSTRAINT "BusinessBillingDraft_period_check" CHECK ("period" ~ '^(19|20)[0-9]{2}-(0[1-9]|1[0-2])$');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public."BusinessBillingDraft"'::regclass AND conname='BusinessBillingDraft_status_check') THEN
    ALTER TABLE public."BusinessBillingDraft" ADD CONSTRAINT "BusinessBillingDraft_status_check" CHECK ("status" = 'DRAFT_BLOCKED' AND "taxAmountPaise" IS NULL AND "totalPaise" IS NULL);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public."BusinessBillingDraft"'::regclass AND conname='BusinessBillingDraft_currency_check') THEN
    ALTER TABLE public."BusinessBillingDraft" ADD CONSTRAINT "BusinessBillingDraft_currency_check" CHECK ("currency" = 'INR');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public."BusinessBillingDraft"'::regclass AND conname='BusinessBillingDraft_units_check') THEN
    ALTER TABLE public."BusinessBillingDraft" ADD CONSTRAINT "BusinessBillingDraft_units_check" CHECK ("attemptedUnits" BETWEEN 0 AND 1000000 AND "completedUnits" >= 0 AND "failedUnits" >= 0 AND "completedUnits" + "failedUnits" = "attemptedUnits" AND "usageCallCount" BETWEEN 0 AND "attemptedUnits");
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public."BusinessBillingDraft"'::regclass AND conname='BusinessBillingDraft_amount_check') THEN
    ALTER TABLE public."BusinessBillingDraft" ADD CONSTRAINT "BusinessBillingDraft_amount_check" CHECK ("unitPricePaise" BETWEEN 0 AND 100000 AND "subtotalPaise" BETWEEN 0 AND 9007199254740991 AND "subtotalPaise" = "completedUnits"::BIGINT * "unitPricePaise"::BIGINT);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public."BusinessBillingDraft"'::regclass AND conname='BusinessBillingDraft_hash_check') THEN
    ALTER TABLE public."BusinessBillingDraft" ADD CONSTRAINT "BusinessBillingDraft_hash_check" CHECK ("snapshotHash" ~ '^[a-f0-9]{64}$');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public."BusinessBillingDraft"'::regclass AND conname='BusinessBillingDraft_reference_check') THEN
    ALTER TABLE public."BusinessBillingDraft" ADD CONSTRAINT "BusinessBillingDraft_reference_check" CHECK ("reference" ~ '^B2B-DRAFT-(19|20)[0-9]{2}-(0[1-9]|1[0-2])-[a-f0-9]{64}$');
  END IF;
  ALTER TABLE public."BusinessBillingDraft" ALTER CONSTRAINT "BusinessBillingDraft_payment_owner_fkey" DEFERRABLE INITIALLY DEFERRED;
END $$;
CREATE INDEX IF NOT EXISTS "BusinessBillingDraft_ownerUserId_createdAt_idx" ON public."BusinessBillingDraft"("ownerUserId","createdAt");
CREATE UNIQUE INDEX IF NOT EXISTS "BusinessBillingDraft_linkedPaymentId_ownerUserId_key" ON public."BusinessBillingDraft"("linkedPaymentId","ownerUserId");

CREATE OR REPLACE FUNCTION public.naksharix_billing_draft_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF ROW(NEW."id",NEW."tenantId",NEW."ownerUserId",NEW."period",NEW."reference",NEW."status",NEW."tenantDisplayName",NEW."contractReference",NEW."currency",NEW."attemptedUnits",NEW."completedUnits",NEW."failedUnits",NEW."usageCallCount",NEW."unitPricePaise",NEW."subtotalPaise",NEW."taxAmountPaise",NEW."totalPaise",NEW."snapshotHash",NEW."createdAt")
     IS DISTINCT FROM
     ROW(OLD."id",OLD."tenantId",OLD."ownerUserId",OLD."period",OLD."reference",OLD."status",OLD."tenantDisplayName",OLD."contractReference",OLD."currency",OLD."attemptedUnits",OLD."completedUnits",OLD."failedUnits",OLD."usageCallCount",OLD."unitPricePaise",OLD."subtotalPaise",OLD."taxAmountPaise",OLD."totalPaise",OLD."snapshotHash",OLD."createdAt") THEN
    RAISE EXCEPTION 'BILLING_DRAFT_SNAPSHOT_IMMUTABLE' USING ERRCODE = '23514';
  END IF;
  IF OLD."linkedPaymentId" IS NOT NULL AND NEW."linkedPaymentId" IS DISTINCT FROM OLD."linkedPaymentId" THEN
    RAISE EXCEPTION 'BILLING_DRAFT_REFERENCE_IMMUTABLE' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='BusinessBillingDraft_immutable' AND tgrelid='public."BusinessBillingDraft"'::regclass) THEN
    CREATE TRIGGER "BusinessBillingDraft_immutable" BEFORE UPDATE ON public."BusinessBillingDraft" FOR EACH ROW EXECUTE FUNCTION public.naksharix_billing_draft_immutable();
  END IF;
END $$;
COMMIT;
