#!/usr/bin/env bash
set -euo pipefail

EVIDENCE_DIR="${1:-database-rehearsal-evidence}"
: "${DATABASE_URL:?DATABASE_URL is required}"
: "${PSQL_URL:?PSQL_URL is required}"
: "${POSTGRES_ADMIN_URL:?POSTGRES_ADMIN_URL is required}"
: "${RESTORE_URL:?RESTORE_URL is required}"

mkdir -p "$EVIDENCE_DIR"

node <<'NODE'
const allowed = new Set(['localhost', '127.0.0.1', '::1']);
for (const name of ['DATABASE_URL', 'PSQL_URL', 'POSTGRES_ADMIN_URL', 'RESTORE_URL']) {
  const raw = process.env[name];
  const url = new URL(raw);
  if (!allowed.has(url.hostname)) {
    console.error(`REFUSED: ${name} host ${url.hostname} is not disposable localhost.`);
    process.exit(2);
  }
  if (url.hostname.includes('neon.tech') || url.pathname.replace(/^\//, '') === 'neondb') {
    console.error(`REFUSED: ${name} resembles the production Neon target.`);
    process.exit(2);
  }
}
NODE

echo "PASS: all database targets are disposable localhost" | tee "$EVIDENCE_DIR/safety-guard.txt"

npx prisma validate --schema=prisma/schema.prisma 2>&1 | tee "$EVIDENCE_DIR/prisma-validate.log"
npx prisma generate --schema=prisma/schema.prisma 2>&1 | tee "$EVIDENCE_DIR/prisma-generate.log"

# Deliberately restricted by the localhost guard above. This materializes the
# current schema only in the ephemeral CI source database.
npx prisma db push --skip-generate 2>&1 | tee "$EVIDENCE_DIR/disposable-db-push.log"

psql "$PSQL_URL" -v ON_ERROR_STOP=1 -f scripts/qa-verified-search-migrations.sql \
  2>&1 | tee "$EVIDENCE_DIR/verified-search-migrations.log"

# Rehearse only on the guarded disposable localhost database.
# The preceding db push creates current tables; drop ONLY these empty staging
# tables in ephemeral CI, then apply the exact versioned add-only SQL as if the
# live DB had the previous release schema. Never execute against Neon.
# The new private certificate table references PujaPartner. Rehearse its
# own additive migration too; never use CASCADE or remove a populated table.
for table in ProviderCredentialDocument LearningProgress PujaPartner; do
  test "$(psql "$PSQL_URL" -v ON_ERROR_STOP=1 -Atc "SELECT count(*) FROM public.\"$table\";")" = "0"
done
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -c 'DROP TABLE public."ProviderCredentialDocument";'
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -c 'DROP TABLE public."LearningProgress", public."PujaPartner";'
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -f deploy/sql/20261026-learning-progress.sql \
  2>&1 | tee "$EVIDENCE_DIR/learning-migration-rehearsal.log"
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -f deploy/sql/20261026-puja-partner-registry.sql \
  2>&1 | tee "$EVIDENCE_DIR/puja-migration-rehearsal.log"
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -Atc "
SELECT count(*) FROM information_schema.tables
WHERE table_schema='public' AND table_name IN ('LearningProgress','PujaPartner');" \
  | tee "$EVIDENCE_DIR/feature-table-count.txt"
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -Atc "
SELECT count(*) FROM pg_indexes WHERE schemaname='public'
AND indexname IN ('LearningProgress_userId_lessonId_key','LearningProgress_userId_completedAt_idx','PujaPartner_reviewStatus_createdAt_idx');" \
  | tee "$EVIDENCE_DIR/feature-index-count.txt"
test "$(tr -d '\r\n ' < "$EVIDENCE_DIR/feature-table-count.txt")" = "2"
test "$(tr -d '\r\n ' < "$EVIDENCE_DIR/feature-index-count.txt")" = "3"
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -f prisma/migrations/20261205170000_provider_credential_documents/migration.sql \
  2>&1 | tee "$EVIDENCE_DIR/provider-certificate-migration.log"
test "$(psql "$PSQL_URL" -v ON_ERROR_STOP=1 -Atc "SELECT count(*) FROM pg_constraint WHERE conrelid='public.\"ProviderCredentialDocument\"'::regclass AND contype='c';")" = "3"
test "$(psql "$PSQL_URL" -v ON_ERROR_STOP=1 -Atc "SELECT count(*) FROM pg_constraint WHERE conrelid='public.\"ProviderCredentialDocument\"'::regclass AND contype='f';")" = "2"
echo 'provider_certificate_migration_disposable_only=PASS' | tee "$EVIDENCE_DIR/provider-certificate-migration-gate.txt"
echo 'feature_sql_migrations_disposable_only=PASS' | tee "$EVIDENCE_DIR/feature-migration-gate.txt"

# Rehearse the actual first-install consent migration, not only an IF NOT EXISTS
# no-op after Prisma db push. The localhost guard above must pass and this
# newly created CI-only table must be empty before removal.
test "$(psql "$PSQL_URL" -v ON_ERROR_STOP=1 -Atc 'SELECT count(*) FROM public."MarketingConsent";')" = "0"
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -c 'DROP TABLE public."MarketingConsent";'
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -f deploy/sql/20261124-marketing-consent.sql \
  2>&1 | tee "$EVIDENCE_DIR/marketing-consent-first.log"
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -f deploy/sql/20261124-marketing-consent.sql \
  2>&1 | tee "$EVIDENCE_DIR/marketing-consent-repeat.log"
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -Atc "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name='MarketingConsent';" | tee "$EVIDENCE_DIR/marketing-consent-table-count.txt"
test "$(tr -d '\r\n ' < "$EVIDENCE_DIR/marketing-consent-table-count.txt")" = "1"
# Synthetic rows exist only inside a rolled-back disposable CI transaction.
# Verify the actual schema enforces ownership and supports revocation and deletion.
psql "$PSQL_URL" -v ON_ERROR_STOP=1 <<'SQL' | tee "$EVIDENCE_DIR/marketing-consent-lifecycle.log"
BEGIN;
INSERT INTO public."User" ("id","email","name","referralCode","updatedAt","emailVerifiedAt")
VALUES ('ci-consent-user','consent-fixture@example.invalid','CI fixture','ci-consent-ref',now(),now());
INSERT INTO public."MarketingConsent" ("userId","emailAtConsent","interest","locale","source","consentVersion","confirmedAt","updatedAt")
VALUES ('ci-consent-user','consent-fixture@example.invalid','kundli','en','website-email-updates','email-updates-v1-20261124',now(),now());
DO $$
BEGIN
  BEGIN
    INSERT INTO public."MarketingConsent" ("userId","emailAtConsent","interest","locale","source","consentVersion","confirmedAt","updatedAt")
    VALUES ('ci-consent-user','duplicate@example.invalid','kundli','en','fixture','fixture',now(),now());
    RAISE EXCEPTION 'duplicate user consent accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO public."MarketingConsent" ("userId","emailAtConsent","interest","locale","source","consentVersion","confirmedAt","updatedAt")
    VALUES ('missing-ci-user','orphan@example.invalid','kundli','en','fixture','fixture',now(),now());
    RAISE EXCEPTION 'orphan consent accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
  UPDATE public."MarketingConsent" SET "revokedAt"=now() WHERE "userId"='ci-consent-user';
  IF NOT EXISTS (SELECT 1 FROM public."MarketingConsent" WHERE "userId"='ci-consent-user' AND "revokedAt" IS NOT NULL) THEN
    RAISE EXCEPTION 'revocation not persisted';
  END IF;
  -- Re-consent using the original verified address, then change the address.
  -- An unrevoked but stale-address record must no longer qualify.
  UPDATE public."MarketingConsent" SET "revokedAt"=NULL WHERE "userId"='ci-consent-user';
  UPDATE public."User" SET "email"='changed@example.invalid' WHERE "id"='ci-consent-user';
  IF EXISTS (SELECT 1 FROM public."MarketingConsent" c JOIN public."User" u ON u.id=c."userId" WHERE u.id='ci-consent-user' AND c."emailAtConsent"=u.email AND c."revokedAt" IS NULL) THEN
    RAISE EXCEPTION 'stale email qualified';
  END IF;
  DELETE FROM public."User" WHERE id='ci-consent-user';
  IF EXISTS (SELECT 1 FROM public."MarketingConsent" WHERE "userId"='ci-consent-user') THEN
    RAISE EXCEPTION 'deleted account retained consent';
  END IF;
END $$;
ROLLBACK;
SQL
echo 'marketing_consent_disposable_lifecycle=PASS' | tee "$EVIDENCE_DIR/marketing-consent-gate.txt"

# Only ephemeral localhost PostgreSQL: also validate the new payment extension
# is idempotent, non-destructive and compatible with the generated Prisma schema.
# Never route this script to Neon or a production connection.
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -f deploy/sql/20261029_unified_razorpay_commerce.sql \
  2>&1 | tee "$EVIDENCE_DIR/unified-payment-migration-first.log"
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -f deploy/sql/20261029_unified_razorpay_commerce.sql \
  2>&1 | tee "$EVIDENCE_DIR/unified-payment-migration-repeat.log"
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -Atc "
SELECT
 (SELECT count(*) FROM pg_type t JOIN pg_enum e ON e.enumtypid=t.oid WHERE t.typname='PaymentPurpose' AND e.enumlabel='SHOP_ORDER')
 +(SELECT count(*) FROM pg_type t JOIN pg_enum e ON e.enumtypid=t.oid WHERE t.typname='ReportPaymentStatus' AND e.enumlabel='REFUNDED')
 +(SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='ShopOrder' AND column_name='fulfillmentEvidenceUrl');" \
 | tee "$EVIDENCE_DIR/unified-payment-schema-count.txt"
test "$(tr -d '\r\n ' < "$EVIDENCE_DIR/unified-payment-schema-count.txt")" = "3"
echo 'unified_payment_additive_migration_disposable_only=PASS' | tee "$EVIDENCE_DIR/unified-payment-schema-gate.txt"

# Rehearse the country-aware shipping migration twice in this disposable database only.
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -f deploy/sql/20261124-country-aware-shop-shipping.sql \
  2>&1 | tee "$EVIDENCE_DIR/shop-shipping-migration-first.log"
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -f deploy/sql/20261124-country-aware-shop-shipping.sql \
  2>&1 | tee "$EVIDENCE_DIR/shop-shipping-migration-repeat.log"
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -Atc "
SELECT
 (SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='ShopOrder' AND column_name IN ('deliveryCountry','shippingQuote'))
 +(SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name='ShopShippingRate')
 +(SELECT count(*) FROM pg_indexes WHERE schemaname='public' AND indexname='ShopShippingRate_country_productId_postalPrefix_key');" \
 | tee "$EVIDENCE_DIR/shop-shipping-schema-count.txt"
test "$(tr -d '\r\n ' < "$EVIDENCE_DIR/shop-shipping-schema-count.txt")" = "4"
echo 'shop_shipping_additive_migration_disposable_only=PASS'


psql "$PSQL_URL" -v ON_ERROR_STOP=1 -Atc \
  "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('User','Session','OtpToken');" \
  | tee "$EVIDENCE_DIR/source-required-table-count.txt"
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -Atc \
  "SELECT count(*) FROM pg_indexes WHERE schemaname='public' AND tablename='OtpToken' AND indexname='OtpToken_email_purpose_idx';" \
  | tee "$EVIDENCE_DIR/source-otp-index-count.txt"

test "$(tr -d '\r\n ' < "$EVIDENCE_DIR/source-required-table-count.txt")" = "3"
test "$(tr -d '\r\n ' < "$EVIDENCE_DIR/source-otp-index-count.txt")" = "1"

pg_dump "$PSQL_URL" \
  --schema-only \
  --no-owner \
  --no-privileges \
  --file "$EVIDENCE_DIR/schema-backup.sql"
test -s "$EVIDENCE_DIR/schema-backup.sql"
sha256sum "$EVIDENCE_DIR/schema-backup.sql" | tee "$EVIDENCE_DIR/schema-backup.sha256"

psql "$POSTGRES_ADMIN_URL" -v ON_ERROR_STOP=1 -c 'DROP DATABASE IF EXISTS naksharix_restore_rehearsal;'
psql "$POSTGRES_ADMIN_URL" -v ON_ERROR_STOP=1 -c 'CREATE DATABASE naksharix_restore_rehearsal;'
# pg_dump from a newer GitHub runner client may emit a session-only setting
# introduced in PostgreSQL 17. The disposable target is PostgreSQL 16.
# Keep the exact, SHA-verified backup untouched; strip ONLY the known,
# compatibility-only SET from the separate restore input. All DDL remains intact.
restore_sql="$EVIDENCE_DIR/schema-restore-compatible.sql"
if grep -Fxq 'SET transaction_timeout = 0;' "$EVIDENCE_DIR/schema-backup.sql"; then
  sed '/^SET transaction_timeout = 0;$/d' "$EVIDENCE_DIR/schema-backup.sql" > "$restore_sql"
  echo 'POSTGRES_16_SESSION_SETTING_COMPAT=SET_transaction_timeout_omitted' | tee "$EVIDENCE_DIR/restore-compatibility.txt"
else
  cp "$EVIDENCE_DIR/schema-backup.sql" "$restore_sql"
  echo 'POSTGRES_16_SESSION_SETTING_COMPAT=not_needed' | tee "$EVIDENCE_DIR/restore-compatibility.txt"
fi
test -s "$restore_sql"
sha256sum "$restore_sql" | tee "$EVIDENCE_DIR/schema-restore-compatible.sha256"
psql "$RESTORE_URL" -v ON_ERROR_STOP=1 -f "$restore_sql" \
  2>&1 | tee "$EVIDENCE_DIR/restore-apply.log"

# Compare semantic definitions, not generated catalog names. PostgreSQL exposes
# NOT NULL entries through information_schema with object-id-derived names such
# as 2200_16587_1_not_null; those names legitimately change after restore.
# Nullability is already compared through information_schema.columns.
inventory_query="COPY (
  SELECT 'COLUMN' AS kind,
         table_name AS object_name,
         column_name AS item_name,
         data_type || '|' || is_nullable || '|' || COALESCE(column_default, '') AS definition
  FROM information_schema.columns
  WHERE table_schema='public'
  UNION ALL
  SELECT 'INDEX', tablename, indexname, regexp_replace(indexdef, '\\s+', ' ', 'g')
  FROM pg_indexes
  WHERE schemaname='public'
  UNION ALL
  SELECT 'TABLE', table_name, '', table_type
  FROM information_schema.tables
  WHERE table_schema='public'
  UNION ALL
  SELECT 'CONSTRAINT',
         c.conrelid::regclass::text,
         c.contype::text,
         regexp_replace(pg_get_constraintdef(c.oid, true), '\\s+', ' ', 'g')
  FROM pg_constraint c
  JOIN pg_namespace n ON n.oid = c.connamespace
  WHERE n.nspname='public' AND c.conrelid <> 0
  UNION ALL
  SELECT 'ENUM',
         t.typname,
         e.enumsortorder::text,
         e.enumlabel
  FROM pg_type t
  JOIN pg_namespace n ON n.oid = t.typnamespace
  JOIN pg_enum e ON e.enumtypid = t.oid
  WHERE n.nspname='public'
  ORDER BY 1,2,3,4
) TO STDOUT WITH CSV"

psql "$PSQL_URL" -v ON_ERROR_STOP=1 -c "$inventory_query" > "$EVIDENCE_DIR/source-inventory.csv"
psql "$RESTORE_URL" -v ON_ERROR_STOP=1 -c "$inventory_query" > "$EVIDENCE_DIR/restore-inventory.csv"

if ! diff -u "$EVIDENCE_DIR/source-inventory.csv" "$EVIDENCE_DIR/restore-inventory.csv" \
  > "$EVIDENCE_DIR/inventory.diff"; then
  cat "$EVIDENCE_DIR/inventory.diff"
  echo "FAILED: source and restored semantic inventories differ" >&2
  exit 1
fi

echo "PASS: source and restored semantic inventories match" | tee "$EVIDENCE_DIR/inventory-match.txt"

psql "$RESTORE_URL" -v ON_ERROR_STOP=1 -Atc \
  "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('User','Session','OtpToken');" \
  | tee "$EVIDENCE_DIR/restore-required-table-count.txt"
psql "$RESTORE_URL" -v ON_ERROR_STOP=1 -Atc \
  "SELECT count(*) FROM pg_indexes WHERE schemaname='public' AND tablename='OtpToken' AND indexname='OtpToken_email_purpose_idx';" \
  | tee "$EVIDENCE_DIR/restore-otp-index-count.txt"

test "$(tr -d '\r\n ' < "$EVIDENCE_DIR/restore-required-table-count.txt")" = "3"
test "$(tr -d '\r\n ' < "$EVIDENCE_DIR/restore-otp-index-count.txt")" = "1"

{
  echo "environment=disposable_postgresql"
  echo "source_schema_materialized=PASS"
  echo "feature_migrations_verified_on_disposable_legacy_schema=PASS"
  echo "unified_payment_additive_migration_disposable_only=PASS"
  echo "schema_backup_created=PASS"
  echo "separate_restore_database_created=PASS"
  echo "restore_apply=PASS"
  echo "source_restore_semantic_inventory_match=PASS"
  echo "otp_required_schema=PASS"
  echo "production_database_touched=false"
  echo "production_database_writes=zero"
  echo "production_migrations_executed=zero"
} | tee "$EVIDENCE_DIR/summary.txt"
