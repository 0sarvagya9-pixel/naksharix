import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, statSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

// Execute the workflow's actual data-free writer and EXIT trap with synthetic
// metadata. No database, age key, dump, network or repository secret is used.
const workflow = readFileSync('.github/workflows/free-encrypted-db-backup.yml', 'utf8');
function step(name) {
  const marker = `      - name: ${name}\n`;
  const start = workflow.indexOf(marker);
  assert.ok(start >= 0 && workflow.indexOf(marker, start + 1) === -1, 'Unique workflow step');
  const next = workflow.indexOf('\n      - name:', start + marker.length);
  return workflow.slice(start, next === -1 ? undefined : next);
}
function runBody(name) {
  const block = step(name);
  const marker = '        run: |\n';
  const start = block.indexOf(marker);
  assert.ok(start >= 0);
  return block.slice(start + marker.length).split('\n').map(line => {
    if (!line.trim()) return '';
    assert.ok(line.startsWith('          '), 'Only this literal run block is executed');
    return line.slice(10);
  }).join('\n');
}
const writerName = 'Record allowlisted recovery diagnostics after cleanup';
const writer = runBody(writerName);
const restore = runBody('Restore encrypted archive into disposable isolated PostgreSQL 17');
const prefixEnd = restore.indexOf('record_recovery_phase container_start\n');
assert.ok(prefixEnd > 0);
const trapSetup = restore.slice(0, prefixEnd);
const outcomeVariables = [
  'RECOVERY_SOURCE_GUARD', 'RECOVERY_CHECKOUT', 'RECOVERY_AGE_INSTALL',
  'RECOVERY_IDENTITY', 'RECOVERY_EXPORT', 'RECOVERY_RESTORE',
  'RECOVERY_CIPHERTEXT_UPLOAD', 'RECOVERY_SUCCESS_EVIDENCE', 'RECOVERY_CLEANUP',
];
const phases = [
  'restore_start', 'container_start', 'postgres_ready', 'decrypt_restore',
  'public_minima', 'restored_manifest', 'snapshot_parity', 'sequence_index',
  'sequence_compare', 'marketing_presence', 'restore_verified',
];
const checks = [];
const privateMarker = 'SYNTHETIC_PRIVATE_VALUE_NEVER_RETAIN';
function environment(directory, extra = {}) {
  return {
    PATH: process.env.PATH,
    RUNNER_TEMP: directory,
    GITHUB_SHA: 'a'.repeat(40),
    GITHUB_RUN_ID: '123456789',
    GITHUB_RUN_ATTEMPT: '2',
    ...Object.fromEntries(outcomeVariables.map(name => [name, 'success'])),
    BACKUP_DATABASE_URL: `postgresql://fixture:${privateMarker}@invalid.invalid/example`,
    UNRELATED_PRIVATE_VALUE: privateMarker,
    ...extra,
  };
}
function execute(script, env) {
  return spawnSync('bash', ['--noprofile', '--norc', '-euo', 'pipefail', '-c', script], {
    env, encoding: 'utf8', timeout: 10000,
  });
}
function fixture(name, test) {
  const directory = mkdtempSync(path.join(tmpdir(), 'nx-recovery-diagnostic-'));
  try { test(directory); checks.push(name); }
  finally { rmSync(directory, { recursive: true, force: true }); }
}
function readReceipt(directory, env = environment(directory)) {
  const result = execute(writer, env);
  assert.equal(result.status, 0, 'Actual data-free workflow writer exits successfully');
  assert.equal(result.signal, null);
  assert.equal(result.stderr, '');
  const file = path.join(directory, 'naksharix-recovery-diagnostic.json');
  const body = readFileSync(file, 'utf8');
  assert.ok(!body.includes(privateMarker) && !result.stdout.includes(privateMarker), 'No synthetic private input is serialized or printed');
  assert.equal(statSync(file).mode & 0o777, 0o600);
  const receipt = JSON.parse(body);
  assert.deepEqual(Object.keys(receipt).sort(), [
    'schemaVersion', 'kind', 'isBackup', 'isRestoreAcceptanceReceipt', 'sourceCommit',
    'workflowRunId', 'workflowRunAttempt', 'restore', 'manifestComparison', 'stepOutcomes',
  ].sort());
  assert.equal(receipt.kind, 'data-free-recovery-diagnostic');
  assert.equal(receipt.isBackup, false);
  assert.equal(receipt.isRestoreAcceptanceReceipt, false);
  assert.deepEqual(Object.keys(receipt.restore).sort(), ['phase', 'exitCode', 'metadata'].sort());
  assert.deepEqual(Object.keys(receipt.manifestComparison).sort(), ['status', 'sections'].sort());
  assert.deepEqual(Object.keys(receipt.stepOutcomes).sort(), [
    'sourceGuard', 'checkout', 'ageInstall', 'identity', 'export', 'restore',
    'ciphertextUpload', 'successEvidence', 'cleanup',
  ].sort());
  return receipt;
}

for (const phase of phases) {
  fixture(`unchanged exit and safe phase: ${phase}`, directory => {
    const status = phase === 'restore_verified' ? 0 : 37;
    const result = execute(`${trapSetup}\nrecord_recovery_phase ${phase}\nexit ${status}\n`, environment(directory));
    assert.equal(result.status, status, 'Diagnostic EXIT trap must preserve the original exit code');
    assert.equal(result.stdout, '');
    assert.equal(result.stderr, '');
    const receipt = readReceipt(directory, environment(directory, { RECOVERY_RESTORE: status ? 'failure' : 'success' }));
    assert.deepEqual(receipt.restore, { phase, exitCode: status, metadata: 'exit_observed' });
    assert.equal(receipt.sourceCommit, 'a'.repeat(40));
    assert.equal(receipt.workflowRunId, '123456789');
    assert.equal(receipt.workflowRunAttempt, '2');
  });
}
fixture('pipefail exit remains nonzero', directory => {
  const result = execute(`${trapSetup}\nrecord_recovery_phase decrypt_restore\nprintf synthetic | (cat >/dev/null; exit 43)\n`, environment(directory));
  assert.equal(result.status, 43);
  assert.equal(readReceipt(directory).restore.exitCode, 43);
});
fixture('failed metadata write cannot mask existing failure', directory => {
  const result = execute(`${trapSetup}\nrecovery_diagnostic_file=/dev/null/unwritable\nexit 47\n`, environment(directory));
  assert.equal(result.status, 47);
});
fixture('early guard failure and skipped checkout still produce data-free diagnostic', directory => {
  const overrides = Object.fromEntries(outcomeVariables.map(name => [name, 'skipped']));
  const receipt = readReceipt(directory, environment(directory, { ...overrides, RECOVERY_SOURCE_GUARD: 'failure', RECOVERY_CLEANUP: 'success' }));
  assert.deepEqual(receipt.restore, { phase: 'unavailable', exitCode: null, metadata: 'missing_or_invalid' });
  assert.equal(receipt.stepOutcomes.sourceGuard, 'failure');
  assert.equal(receipt.stepOutcomes.checkout, 'skipped');
  assert.equal(receipt.stepOutcomes.cleanup, 'success');
});
fixture('started phase with no exit is not success', directory => {
  writeFileSync(path.join(directory, 'naksharix-recovery-restore-phase'), 'snapshot_parity\n');
  assert.deepEqual(readReceipt(directory).restore, { phase: 'snapshot_parity', exitCode: null, metadata: 'started_without_exit' });
});
for (const [label, value] of [
  ['unapproved phase', `${privateMarker}\n1\n`],
  ['unapproved appended field', `snapshot_parity\n1\n${privateMarker}\n`],
  ['unapproved exit', `snapshot_parity\n${privateMarker}\n`],
  ['out-of-range exit', 'snapshot_parity\n256\n'],
  ['negative exit', 'snapshot_parity\n-1\n'],
  ['oversized input', privateMarker.repeat(10)],
]) {
  fixture(`reject ${label}`, directory => {
    writeFileSync(path.join(directory, 'naksharix-recovery-restore-phase'), value);
    assert.deepEqual(readReceipt(directory).restore, { phase: 'unavailable', exitCode: null, metadata: 'missing_or_invalid' });
  });
}
fixture('phase-file symlink is not followed', directory => {
  const source = path.join(directory, 'synthetic-private-source');
  writeFileSync(source, privateMarker);
  symlinkSync(source, path.join(directory, 'naksharix-recovery-restore-phase'));
  assert.deepEqual(readReceipt(directory).restore, { phase: 'unavailable', exitCode: null, metadata: 'missing_or_invalid' });
});
fixture('unapproved identity and outcomes never become arbitrary output', directory => {
  const receipt = readReceipt(directory, environment(directory, {
    GITHUB_SHA: privateMarker, GITHUB_RUN_ID: privateMarker, GITHUB_RUN_ATTEMPT: privateMarker,
    ...Object.fromEntries(outcomeVariables.map(name => [name, privateMarker])),
  }));
  assert.equal(receipt.sourceCommit, null);
  assert.equal(receipt.workflowRunId, null);
  assert.equal(receipt.workflowRunAttempt, null);
  assert.ok(Object.values(receipt.stepOutcomes).every(value => value === 'unknown'));
});
fixture('cleanup failure is retained', directory => {
  const receipt = readReceipt(directory, environment(directory, { RECOVERY_CLEANUP: 'failure' }));
  assert.equal(receipt.stepOutcomes.cleanup, 'failure');
});

const sections = ['schema', 'relation', 'column', 'index', 'constraint', 'trigger',
  'routine', 'enum', 'policy', 'sequence', 'view', 'row'];
const privateDigest = 'e'.repeat(64);
function sectionProof(directory, changed = []) {
  const proof = path.join(directory, 'recovery-proof');
  mkdirSync(proof);
  for (const side of ['source', 'restored']) writeFileSync(path.join(proof, side + '.sha256.sections'),
    sections.map(section => section + '\t' + (side === 'restored' && changed.includes(section) ? 'f'.repeat(64) : privateDigest)).join('\n') + '\n');
  return proof;
}
for (const changed of [[], ['row'], ['index', 'routine']]) fixture('static section comparison: ' + changed.join(','), directory => {
  sectionProof(directory, changed);
  const receipt = readReceipt(directory);
  assert.deepEqual(receipt.manifestComparison, {status: 'compared', sections: Object.fromEntries(sections.map(section =>
    [section, changed.includes(section) ? 'mismatch' : 'match']))});
  const body = readFileSync(path.join(directory, 'naksharix-recovery-diagnostic.json'), 'utf8');
  assert(!body.includes(privateDigest) && !body.includes('f'.repeat(64)), 'Aggregate digests never leave the private proof directory');
});
fixture('missing section metadata stays unavailable', directory => {
  assert.deepEqual(readReceipt(directory).manifestComparison, {status:'unavailable',sections:null});
});
for (const [label, content] of [
  ['private text', privateMarker],
  ['unknown category', sections.map(section => (section === 'row' ? privateMarker : section) + '\t' + privateDigest).join('\n')],
  ['oversized metadata', privateMarker.repeat(100)],
  ['duplicate category', sections.map(section => (section === 'row' ? 'schema' : section) + '\t' + privateDigest).join('\n')],
]) fixture('reject section ' + label, directory => {
  const proof = sectionProof(directory);
  writeFileSync(path.join(proof, 'restored.sha256.sections'), content);
  assert.deepEqual(readReceipt(directory).manifestComparison, {status:'unavailable',sections:null});
});
fixture('section metadata symlink is not followed', directory => {
  const proof = sectionProof(directory), target = path.join(proof, 'restored.sha256.sections');
  rmSync(target);
  symlinkSync(path.join(proof, 'source.sha256.sections'), target);
  assert.deepEqual(readReceipt(directory).manifestComparison, {status:'unavailable',sections:null});
});
fixture('private proof directory symlink is not followed', directory => {
  const proof = path.join(directory, 'recovery-proof'), target = path.join(directory, 'other-proof');
  mkdirSync(target);symlinkSync(target, proof);
  assert.deepEqual(readReceipt(directory).manifestComparison, {status:'unavailable',sections:null});
});

assert.match(step(writerName), /^        if: always\(\)$/m);
assert.ok(workflow.indexOf('      - name: Destroy isolated restore and temporary private key') < workflow.indexOf(`      - name: ${writerName}`));
const upload = step('Retain only the data-free diagnostic JSON');
assert.match(upload, /^        if: always\(\) && steps\.recovery_diagnostic\.outcome == 'success'$/m);
assert.match(upload, /^          path: \$\{\{ runner\.temp \}\}\/naksharix-recovery-diagnostic\.json$/m);
assert.match(upload, /^          name: naksharix-recovery-diagnostic-\$\{\{ github\.run_id \}\}-\$\{\{ github\.run_attempt \}\}$/m);
assert.match(upload, /^          retention-days: 7$/m);
assert.match(upload, /^          if-no-files-found: error$/m);
assert.doesNotMatch(upload, /path:[^\n]*\*/);
assert.equal((workflow.match(/uses: actions\/upload-artifact@v4/g) || []).length, 2, 'Only existing ciphertext and exact data-free JSON uploads');
checks.push('exact failure-safe metadata-only upload contract');
console.log(`RECOVERY_DATA_FREE_DIAGNOSTIC_QA=PASS;CHECKS=${checks.length};NO_DATABASE_OR_BACKUP_RUN=YES`);
