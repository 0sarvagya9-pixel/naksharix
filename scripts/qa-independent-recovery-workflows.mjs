import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const backup=readFileSync(".github/workflows/free-encrypted-db-backup.yml","utf8");
const exporter=readFileSync("scripts/ops/stream-verified-backup.sh","utf8");
const watch=readFileSync(".github/workflows/encrypted-recovery-watch.yml","utf8");

// Never automatically export customer data simply because a workflow changed.
// The scheduled independent recovery and owner-initiated dispatch remain intact.
assert.doesNotMatch(backup,/^  push:/m,"Workflow edits must not trigger immediate database exports.");
assert.match(backup,/schedule:\s*\n\s+- cron: '43 4 \* \* \*'/);
assert.match(backup,/workflow_dispatch:/);
assert.match(backup,/BACKUP_DATABASE_URL: \$\{\{ secrets\.BACKUP_DATABASE_URL \}\}/);
const ownerChosenRecipient="age1avd5935xphjzsqec79h5fae3sqen2w8nnwzgnwdqmxga56h3mcjsd09atm";
assert.equal((backup.match(/BACKUP_AGE_RECIPIENT: age1[0-9a-z]+/g)||[]).length,1,
  "Exactly one owner-selected public recipient must be pinned in this workflow.");
assert.ok(backup.includes("BACKUP_AGE_RECIPIENT: "+ownerChosenRecipient),
  "Must preserve owner's explicitly selected existing age public recipient.");
assert.ok(!backup.includes("vars.BACKUP_AGE_RECIPIENT"),
  "No separate repository variable should be needed for the owner-selected recipient.");
assert.ok(backup.includes("Missing BACKUP_DATABASE_URL repository secret or owner public recipient"),
  "Missing protected database secret must fail closed before export.");
assert.ok(!backup.includes("AGE-SECRET-KEY-"),
  "Private age identities must never appear in workflow source.");
assert.match(backup,/EXPECTED_SOURCE_HOST: ep-royal-glitter-aqy6jkqz\.c-8\.us-east-1\.aws\.neon\.tech/);
assert.match(backup,/BACKUP_SOURCE_DIRECT_TLS_HOST_GUARD=PASS/);
assert.match(backup,/PGOPTIONS: -c default_transaction_read_only=on/);
assert.match(backup,/bash \/proof\/stream-verified-backup\.sh/);
assert.match(exporter,/SHOW transaction_read_only/);
assert.match(exporter,/SELECT pg_export_snapshot\(\)/);
assert.match(exporter,/--snapshot="\$snapshot"/);
assert.match(backup,/compare; do[\s\S]*verify-restored-sequences\.sh/);
assert.match(exporter,/--format=custom --no-owner --no-privileges/);
assert.match(backup,/age -r "\$BACKUP_AGE_RECIPIENT" -r "\$NAKSHARIX_VERIFY_RECIPIENT"/);
assert.match(backup,/age --decrypt --identity/);
assert.match(backup,/pg_restore[\s\S]{0,200}--exit-on-error/);
assert.match(backup,/pg_isready -h 127\.0\.0\.1 -U postgres -q/);
assert.match(backup,/psql -h 127\.0\.0\.1 -U postgres -d postgres -Atqc 'SELECT 1'/);
assert.match(backup,/ISOLATED_POSTGRES_TCP_NOT_READY/);
assert.match(backup,/pg_restore[\s\S]{0,80}-h 127\.0\.0\.1/);
assert.match(backup,/SCHEMA_COUNTS=/);
assert.match(backup,/retention-days: 7/);
assert.match(backup,/if: env\.NAKSHARIX_VERIFIED_RESTORE == 'YES'/);
assert.match(backup,/shred -u/);
assert.ok(backup.indexOf("age --decrypt --identity") < backup.indexOf("actions/upload-artifact@v4"),
  "Artifact must be uploaded only AFTER a real ciphertext decrypt and independent restore.");
assert.ok(!exporter.includes("--schema") && !backup.includes("--schema-only") && !backup.includes("BACKUP_ENCRYPTION_KEY"),
  "Backing up the schema alone or copying Vercel private encryption key is prohibited.");
assert.ok(!backup.includes("actions/download-artifact"),
  "Encrypted backup must be produced from the live direct read-only source, not a fixture.");

// Watcher must not accept a stale or synthetic job, or pretend the Vercel
// provider succeeded merely because the independently restored GitHub archive did.
assert.match(watch,/actions: read/);
assert.match(watch,/steps\.primary\.outcome == 'failure'/);
assert.match(watch,/workflow_runs/);
assert.match(watch,/x\.head_branch==='main'/);
assert.match(watch,/x\.status==='completed' && x\.conclusion==='success'/);
assert.match(watch,/Date\.now\(\)-36\*60\*60\*1000/);
assert.match(watch,/name='naksharix-encrypted-postgres-'\+id/);
assert.match(watch,/!x\.expired/);
assert.match(watch,/x\.workflow_run\?\.id===Number\(id\)/);
assert.match(watch,/steps\.primary\.outcome != 'success' && steps\.independent\.outcome != 'success'/);
assert.match(watch,/Vercel Sandbox primary remains separately quota-blocked; no Vercel receipt is claimed/);
console.log("NAKSHARIX_INDEPENDENT_ENCRYPTED_RECOVERY_WORKFLOW_CONTRACT=PASS;NO_LIVE_BACKUP_CLAIM=YES");
await import('./qa-recovery-diagnostics.mjs');
await import('./qa-recovery-manifest-sections.mjs');
