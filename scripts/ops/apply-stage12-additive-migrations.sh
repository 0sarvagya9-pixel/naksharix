#!/usr/bin/env bash
# Fail-closed executor for the 16 approved additive Prisma SQL migrations from
# complete-production-polish (a65288a3) to development/seo-completion-20261204.
# Use --dry-run to validate all 16 files, SHA-256 digests, and destructive-SQL guards
# without touching any database. Real execution requires explicit owner confirmation.
set -euo pipefail

DRY_RUN=0
if [ "${1:-}" = "--dry-run" ]; then
  DRY_RUN=1
elif [ "$#" -gt 0 ]; then
  echo "Usage: $0 [--dry-run]" >&2
  exit 2
fi

MIGRATIONS=(
  "20261201131500_global_ui_language_preference:a29dd761828bf0fc45abf80dbfae7ad51b914f1fe91944e80f20392efb57ee26"
  "20261202080000_verified_search_placements:87019f9d08e7e6409d5164eae71ecafd29c654a64d1b90eabcce019e78bc5420"
  "20261202080010_initial_verified_search_terms:ca279cb28cf053c25f605f47c7b95df66918826dde40617dec8950134b43bd80"
  "20261202080020_search_result_descriptions:4a61d4d200a2ca43a368f2ddfb9928c3d61f0cb88c48b4e1bc7d7dac59fad9ac"
  "20261202080030_refresh_verified_search_snapshot:d1aa96e91c91d8cde8786515a46ffefdbf145e375a89397f8e8c4bcd5afcb609"
  "20261203153000_development_answer_aliases:1337c7e4a3e7c177ce6d8dd9289f3516a48173f96d4016ced00989600b50e6eb"
  "20261203153500_development_topic_aliases:4a27295decbb310535886ebef0699a72a80f8441498fc8795f6d5b2d4dcbece4"
  "20261203154500_additional_preview_answer_searches:a182a18dd42bf098815fa3b8d2c41b7849724f70a3f1368600b9fdd23c591626"
  "20261203154500_business_document_locale:6bbbb2d8e66d515fafe3c1786c03fecb12e9ffbf3ffdcf236b70966632e5f4d9"
  "20261203161000_protected_nakshatra_names:384fc58220441dddb9059974108702cb82da2a5dc0a5ab236499829d2a06677a"
  "20261203161500_verified_guide_name_variants:72e932fc559c512d1a190452a10c9d601a71feb6d9eb9889866b22e9ecf4f7de"
  "20261203161600_five_shard_preview_questions:9f0ae69791c2a839fcbcfe034fe3914c2ce94ef6a965554477db826fb89a4330"
  "20261203200000_application_search_placements:872fbd23fb1f507d1692472c4b4a177e459f74053d9163475ccc64bd76169df0"
  "20261203200010_verified_application_search_terms:6fe3dab446889c2dc4a6605e0d3eb85ddf4df7ad25642d9ededd94eee064d97b"
  "20261204041500_receipted_public_search_headings:4a8818a96d6a9ad6e1359a9dbf83f7e35ecc7a3178f41e0652e749b19131b395"
  "20261205170000_provider_credential_documents:6d10e58fb868d6a328190087b0d45622360f84dfd3a9a2eb297449284a38a0c2"
)

compute_sha256() {
  local file="$1"
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$file" | awk '{print $1}'
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$file" | awk '{print $1}'
  else
    node -e 'const fs=require("fs"),c=require("crypto");process.stdout.write(c.createHash("sha256").update(fs.readFileSync(process.argv[1])).digest("hex"))' "$file"
  fi
}

for entry in "${MIGRATIONS[@]}"; do
  name="${entry%%:*}"
  expected="${entry##*:}"
  sql="prisma/migrations/${name}/migration.sql"
  [ -f "$sql" ] || { echo "::error::Missing migration file: $sql" >&2; exit 1; }
  actual="$(compute_sha256 "$sql")"
  [ "$actual" = "$expected" ] || {
    echo "::error::SHA-256 mismatch for $sql (expected $expected, got $actual)" >&2
    exit 1
  }
  if grep -Eiq '\b(DROP[[:space:]]+TABLE|DROP[[:space:]]+COLUMN|TRUNCATE)\b' "$sql"; then
    echo "::error::Forbidden destructive SQL detected in $sql" >&2
    exit 1
  fi
  if grep -Ei '\bDELETE[[:space:]]+FROM\b' "$sql" | grep -Ev '"PublicSearchPlacement"|verified_heading_page' >/dev/null; then
    echo "::error::Unapproved DELETE FROM statement detected in $sql" >&2
    exit 1
  fi
done

RECEIPT_PATH="${MIGRATION_RECEIPT_PATH:-stage12-production-migration-receipt.json}"

if [ "$DRY_RUN" -eq 1 ]; then
  cat > "$RECEIPT_PATH" <<JSON
{
  "status": "PASS_ADDITIVE_MIGRATION_DRY_RUN",
  "mode": "dry_run",
  "migrationsVerified": ${#MIGRATIONS[@]},
  "destructiveSqlPresent": false,
  "databaseTouched": false
}
JSON
  cat "$RECEIPT_PATH"
  exit 0
fi

if [ "${CONFIRM_PRODUCTION_ADDITIVE_MIGRATION:-}" != "YES_APPLY_16_MIGRATIONS" ]; then
  echo "Refusing database execution: set CONFIRM_PRODUCTION_ADDITIVE_MIGRATION=YES_APPLY_16_MIGRATIONS after confirming fresh encrypted backup." >&2
  exit 2
fi

if [ -z "${DATABASE_URL:-}" ]; then
  echo "Refusing database execution: DATABASE_URL is required." >&2
  exit 2
fi

run_psql() {
  if command -v psql >/dev/null 2>&1; then
    PGOPTIONS="-c statement_timeout=30000" psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -X -t -A "$@"
  elif command -v docker >/dev/null 2>&1; then
    docker run --rm --network host -e DATABASE_URL -e PGOPTIONS="-c statement_timeout=30000" \
      -v "$PWD/prisma:/work/prisma:ro" -w /work postgres:17-alpine \
      psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -X -t -A "$@"
  else
    echo "Neither psql nor docker postgres:17-alpine is available." >&2
    exit 2
  fi
}

BEFORE_TABLES="$(run_psql -c "SELECT count(*)::int FROM information_schema.tables WHERE table_schema='public';")"
echo "Connected target verified. Public tables before migrations: ${BEFORE_TABLES}"

for entry in "${MIGRATIONS[@]}"; do
  name="${entry%%:*}"
  sql="prisma/migrations/${name}/migration.sql"
  echo "Applying ${name}..."
  if command -v psql >/dev/null 2>&1; then
    run_psql -f "$sql" >/dev/null
  else
    run_psql -f "/work/$sql" >/dev/null
  fi
done

AFTER_TABLES="$(run_psql -c "SELECT count(*)::int FROM information_schema.tables WHERE table_schema='public';")"
VERIFY_OK="$(run_psql -c "SELECT CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='User' AND column_name='preferredUiLocale') AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='DigitalPackageOrder' AND column_name='documentLocale') AND to_regclass('public.\"ProviderCredentialDocument\"') IS NOT NULL AND to_regclass('public.\"PublicSearchSource\"') IS NOT NULL AND to_regclass('public.\"PublicSearchDocument\"') IS NOT NULL THEN 'OK' ELSE 'FAIL' END;")"

[ "$VERIFY_OK" = "OK" ] || { echo "::error::Post-migration object verification failed." >&2; exit 1; }

cat > "$RECEIPT_PATH" <<JSON
{
  "status": "PASS_ADDITIVE_MIGRATIONS_APPLIED",
  "mode": "apply",
  "migrationsApplied": ${#MIGRATIONS[@]},
  "publicTablesBefore": ${BEFORE_TABLES},
  "publicTablesAfter": ${AFTER_TABLES},
  "postVerify": "${VERIFY_OK}",
  "appliedAtUtc": "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
}
JSON
cat "$RECEIPT_PATH"
