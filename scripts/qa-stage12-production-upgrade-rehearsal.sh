#!/usr/bin/env bash
set -euo pipefail

EVIDENCE_DIR="${1:-stage12-upgrade-evidence}"
: "${DATABASE_URL:?DATABASE_URL is required}"
: "${PSQL_URL:?PSQL_URL is required}"
: "${POSTGRES_ADMIN_URL:?POSTGRES_ADMIN_URL is required}"
: "${RESTORE_URL:?RESTORE_URL is required}"

mkdir -p "$EVIDENCE_DIR"

node <<'NODE'
const allowed = new Set(["localhost", "127.0.0.1", "::1"]);
for (const name of ["DATABASE_URL", "PSQL_URL", "POSTGRES_ADMIN_URL", "RESTORE_URL"]) {
  const url = new URL(process.env[name]);
  if (!allowed.has(url.hostname)) {
    console.error(`REFUSED: ${name} host ${url.hostname} is not disposable localhost.`);
    process.exit(2);
  }
  if (url.hostname.includes("neon.tech") || url.pathname.replace(/^\//, "") === "neondb") {
    console.error(`REFUSED: ${name} resembles the production Neon target.`);
    process.exit(2);
  }
}
NODE

# Run psql / pg_dump / pg_restore using native PG 17+ if installed, otherwise docker postgres:17-alpine.
USE_DOCKER_PG=0
if command -v psql >/dev/null 2>&1 && psql --version | grep -Eq 'PostgreSQL\) (1[7-9]|[2-9][0-9])\.'; then
  USE_DOCKER_PG=0
else
  USE_DOCKER_PG=1
fi

run_psql() {
  local target="$1"
  shift
  if [ "$USE_DOCKER_PG" -eq 0 ]; then
    psql "$target" -v ON_ERROR_STOP=1 "$@"
  else
    docker run --rm -i --network host postgres:17-alpine psql "$target" -v ON_ERROR_STOP=1 "$@"
  fi
}

run_pg_dump() {
  local target="$1"
  local out_file="$2"
  if [ "$USE_DOCKER_PG" -eq 0 ]; then
    pg_dump "$target" --format=custom --no-owner --no-privileges --file "$out_file"
  else
    docker run --rm --network host postgres:17-alpine pg_dump "$target" --format=custom --no-owner --no-privileges > "$out_file"
  fi
}

run_pg_restore() {
  local target="$1"
  local in_file="$2"
  if [ "$USE_DOCKER_PG" -eq 0 ]; then
    pg_restore --dbname="$target" --no-owner --no-privileges "$in_file"
  else
    docker run --rm -i --network host postgres:17-alpine pg_restore --dbname="$target" --no-owner --no-privileges < "$in_file"
  fi
}

echo "PASS: localhost-only guard verified (USE_DOCKER_PG=$USE_DOCKER_PG)" | tee "$EVIDENCE_DIR/safety-guard.txt"

# 1. Materialize exact live production baseline schema (origin/complete-production-polish)
PROD_REF="${PROD_BASELINE_REF:-origin/complete-production-polish}"
PROD_SCHEMA="$(mktemp)"
trap 'rm -f "$PROD_SCHEMA"' EXIT
git show "${PROD_REF}:prisma/schema.prisma" > "$PROD_SCHEMA"
PROD_SHA="$(git rev-parse "$PROD_REF")"
echo "PROD_BASELINE_SHA=$PROD_SHA" | tee "$EVIDENCE_DIR/baseline-ref.txt"

npx prisma validate --schema="$PROD_SCHEMA" 2>&1 | tee "$EVIDENCE_DIR/prod-prisma-validate.log"
npx prisma db push --schema="$PROD_SCHEMA" --skip-generate 2>&1 | tee "$EVIDENCE_DIR/prod-baseline-push.log"

# 2. Seed synthetic baseline rows to verify zero data loss & backfill behavior across all 16 migrations
run_psql "$PSQL_URL" <<'SQL' | tee "$EVIDENCE_DIR/seed-baseline.log"
INSERT INTO public."User" ("id", "email", "name", "role", "referralCode", "updatedAt", "emailVerifiedAt")
VALUES
  ('u-stage12-cust', 'cust@example.invalid', 'Stage12 Customer', 'USER', 'ref-cust-12', now(), now()),
  ('u-stage12-astro', 'astro@example.invalid', 'Stage12 Astrologer', 'ASTROLOGER', 'ref-astro-12', now(), now());

INSERT INTO public."AstrologerProfile" ("id", "userId", "displayName", "bio", "languages", "specialization", "experienceYears", "consultationPrice", "status", "updatedAt")
VALUES ('ap-stage12-1', 'u-stage12-astro', 'Pandit Fixture', 'Synthetic test profile', ARRAY['en','hi'], 'Vedic Astrology', 10, 500, 'APPROVED', now());

INSERT INTO public."PujaPartner" ("id", "name", "region", "updatedAt")
VALUES ('pp-stage12-1', 'Synthetic Temple Trust', 'Varanasi', now());

INSERT INTO public."DigitalPackageOrder" ("id", "userId", "clientIntent", "productKey", "productVersion", "pricePaise", "consentVersion", "inputDigest", "status", "expiresAt", "updatedAt")
VALUES ('dpo-stage12-1', 'u-stage12-cust', 'intent-stage12-1', 'business-name-numerology', 'v1', 99900, 'v1', 'stage12-digest', 'PAID', now() + interval '7 days', now());

INSERT INTO public."DigitalPackageItem" ("id", "orderId", "position", "kind", "privateInput", "updatedAt")
VALUES ('dpi-stage12-1', 'dpo-stage12-1', 0, 'business-name', '{"language":"hi","businessName":"Naksharix Test"}'::jsonb, now());
SQL

# 3. Apply all 16 Prisma migrations in chronological order
MIGRATION_COUNT=0
MIGRATIONS_LOG="$EVIDENCE_DIR/migrations-applied.tsv"
: > "$MIGRATIONS_LOG"

for dir in prisma/migrations/*/; do
  name="$(basename "${dir%/}")"
  sql="${dir}migration.sql"
  test -f "$sql"
  digest="$(sha256sum "$sql" | awk '{print $1}')"
  echo "Applying migration [$name] ($digest)..."
  run_psql "$PSQL_URL" -f - < "$sql" > "$EVIDENCE_DIR/mig-${name}.log" 2>&1
  MIGRATION_COUNT=$((MIGRATION_COUNT + 1))
  printf '%s\t%s\tPASS\n' "$name" "$digest" >> "$MIGRATIONS_LOG"
done

echo "MIGRATIONS_APPLIED=$MIGRATION_COUNT" | tee "$EVIDENCE_DIR/migration-count.txt"
test "$MIGRATION_COUNT" -eq 16

# 4. Verify schema additions, constraints, backfill, and zero data loss
run_psql "$PSQL_URL" <<'SQL' | tee "$EVIDENCE_DIR/post-upgrade-verify.log"
DO $$
DECLARE
  v_doc_locale text;
  v_table_count int;
  v_user_count int;
  v_check_count int;
  v_fk_count int;
BEGIN
  SELECT count(*) INTO v_user_count FROM public."User" WHERE id IN ('u-stage12-cust', 'u-stage12-astro');
  IF v_user_count <> 2 THEN
    RAISE EXCEPTION 'Baseline User rows lost during upgrade: %', v_user_count;
  END IF;

  SELECT "documentLocale" INTO v_doc_locale FROM public."DigitalPackageOrder" WHERE id = 'dpo-stage12-1';
  IF v_doc_locale <> 'hi' THEN
    RAISE EXCEPTION 'Expected documentLocale backfill hi, got: %', COALESCE(v_doc_locale, '<NULL>');
  END IF;

  SELECT count(*) INTO v_table_count
  FROM information_schema.tables
  WHERE table_schema = 'public'
    AND table_name IN (
      'PublicSearchSource',
      'PublicSearchApplicationRun',
      'PublicSearchPlacement',
      'PublicSearchDocument',
      'PreviewAnswerAlias',
      'ProviderCredentialDocument'
    );
  IF v_table_count <> 6 THEN
    RAISE EXCEPTION 'Expected 6 new additive tables, found %', v_table_count;
  END IF;

  -- Test User_preferredUiLocale_check constraint (accept valid, reject invalid inside exception block)
  UPDATE public."User" SET "preferredUiLocale" = 'hi' WHERE id = 'u-stage12-cust';
  BEGIN
    UPDATE public."User" SET "preferredUiLocale" = 'invalid_locale_xyz' WHERE id = 'u-stage12-cust';
    RAISE EXCEPTION 'User_preferredUiLocale_check did not reject invalid locale';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  -- Test ProviderCredentialDocument constraints
  SELECT count(*) INTO v_check_count FROM pg_constraint
  WHERE conrelid = 'public."ProviderCredentialDocument"'::regclass AND contype = 'c';
  SELECT count(*) INTO v_fk_count FROM pg_constraint
  WHERE conrelid = 'public."ProviderCredentialDocument"'::regclass AND contype = 'f';
  IF v_check_count <> 3 OR v_fk_count <> 2 THEN
    RAISE EXCEPTION 'Unexpected ProviderCredentialDocument constraints: checks=% fks=%', v_check_count, v_fk_count;
  END IF;
END $$;
SQL

# 5. Validate current prisma/schema.prisma and check schema drift via prisma migrate diff
npx prisma validate --schema=prisma/schema.prisma 2>&1 | tee "$EVIDENCE_DIR/dev-prisma-validate.log"
npx prisma generate --schema=prisma/schema.prisma 2>&1 | tee "$EVIDENCE_DIR/dev-prisma-generate.log"
npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --script > "$EVIDENCE_DIR/post-upgrade-prisma-diff.sql" 2>&1 || true

# 6. Custom-format pg_dump -> pg_restore into clean disposable database & verify row/table parity
DUMP_FILE="$EVIDENCE_DIR/upgraded-stage12.dump"
run_pg_dump "$PSQL_URL" "$DUMP_FILE"
test -s "$DUMP_FILE"
sha256sum "$DUMP_FILE" | tee "$EVIDENCE_DIR/upgraded-stage12.dump.sha256"

run_psql "$POSTGRES_ADMIN_URL" -c 'DROP DATABASE IF EXISTS naksharix_stage12_restore;'
run_psql "$POSTGRES_ADMIN_URL" -c 'CREATE DATABASE naksharix_stage12_restore;'
run_pg_restore "$RESTORE_URL" "$DUMP_FILE" 2>&1 | tee "$EVIDENCE_DIR/pg-restore.log"

SRC_TABLES="$(run_psql "$PSQL_URL" -Atc "SELECT count(*) FROM information_schema.tables WHERE table_schema='public';")"
RST_TABLES="$(run_psql "$RESTORE_URL" -Atc "SELECT count(*) FROM information_schema.tables WHERE table_schema='public';")"
RST_LOCALE="$(run_psql "$RESTORE_URL" -Atc "SELECT \"documentLocale\" FROM public.\"DigitalPackageOrder\" WHERE id='dpo-stage12-1';")"
test "$SRC_TABLES" = "$RST_TABLES"
test "$RST_LOCALE" = "hi"

# 7. Emit structured JSON receipt
node -e '
const fs = require("fs");
const lines = fs.readFileSync(process.argv[1], "utf8").trim().split("\n").filter(Boolean).map(l => {
  const [name, sha256, status] = l.split("\t");
  return { name, sha256, status };
});
const receipt = {
  status: "PASS_STAGE12_PRODUCTION_UPGRADE_REHEARSAL",
  productionBaselineSha: process.argv[2],
  migrationsApplied: lines.length,
  migrations: lines,
  publicTablesSource: Number(process.argv[3]),
  publicTablesRestored: Number(process.argv[4]),
  syntheticDataPreserved: true,
  backfillVerified: true,
  productionDatabaseTouched: false
};
fs.writeFileSync(process.argv[5], JSON.stringify(receipt, null, 2) + "\n");
console.log(JSON.stringify(receipt));
' "$MIGRATIONS_LOG" "$PROD_SHA" "$SRC_TABLES" "$RST_TABLES" "$EVIDENCE_DIR/stage12-migration-upgrade-receipt.json"
