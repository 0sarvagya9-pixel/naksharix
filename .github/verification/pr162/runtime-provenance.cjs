/* Record reviewed runtime identity without opening a browser or a production URL. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const transport = require('./transport/direct-tls.cjs');
const suite = process.argv[2];
const runnerNames = { guest: 'guest.cjs', navigation: 'navigation.mjs', a17: 'a17.cjs' };
assert(Object.hasOwn(runnerNames, suite), 'Choose one fixed acceptance suite');
const root = transport.appRoot;
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const output = path.join(root, '.qa-acceptance');
const gatePath = path.join(output, 'production-source-gate.json');
const gate = read(gatePath);
assert.equal(gate.phase, 'PASS'); assert.equal(gate.passed, true); assert.equal(gate.suite, suite);
assert.equal(gate.operationsSha, process.env.GITHUB_SHA);
assert.equal(gate.sourceSha, process.env.EXPECTED_SHA); assert.equal(gate.sourceTree, process.env.EXPECTED_TREE);
const relativeRunner = '.github/verification/pr162/' + runnerNames[suite];
const runnerSha256 = hash(fs.readFileSync(path.join(root, relativeRunner)));
assert.equal(runnerSha256, gate.verifiedPayloadHashes[relativeRunner]);
const versions = Object.fromEntries(['playwright', 'playwright-core', '@playwright/test', 'axe-core', 'typescript'].map(name => [name, require(path.join(transport.toolsRoot, name, 'package.json')).version]));
for (const name of ['playwright', 'playwright-core', '@playwright/test']) assert.equal(versions[name], '1.54.1');
assert.equal(versions['axe-core'], '4.10.3'); assert.equal(versions.typescript, '5.9.3');
const strictTransport = transport.describeTransport();
assert.equal(strictTransport.tlsVerificationEnabled, true); assert.equal(strictTransport.ignoreHTTPSErrors, false);
assert.equal(strictTransport.proxyUsed, false); assert.equal(strictTransport.customCAUsed, false);
assert.equal(transport.apiRequestOptions().ignoreHTTPSErrors, false);
let pythonVersions = null;
if (suite === 'a17') {
  assert(process.env.QA_PYTHON && path.isAbsolute(process.env.QA_PYTHON));
  pythonVersions = JSON.parse(execFileSync(process.env.QA_PYTHON, ['-c', 'import json,sys,lxml,httpx; print(json.dumps({"python":sys.version.split()[0],"lxml":lxml.__version__,"httpx":httpx.__version__}))'], { encoding: 'utf8', timeout: 10000 }));
  assert.deepEqual(pythonVersions, { python: '3.12.14', lxml: '6.1.1', httpx: '0.28.1' });
}
const result = {
  phase: 'PASS', suite, recordedAt: new Date().toISOString(), productionRequests: 0,
  runId: process.env.GITHUB_RUN_ID, runAttempt: process.env.GITHUB_RUN_ATTEMPT,
  operationsSha: gate.operationsSha, operationsTree: gate.operationsTree, operationsParent: gate.operationsParent,
  sourceSha: gate.sourceSha, sourceTree: gate.sourceTree,
  sourceGateSha256: hash(fs.readFileSync(gatePath)),
  productionBindingSha256: gate.productionBindingSha256,
  bundleManifestSha256: gate.bundleManifestSha256,
  runner: { path: relativeRunner, sha256: runnerSha256 },
  transportHelper: { path: '.github/verification/pr162/transport/direct-tls.cjs', sha256: hash(fs.readFileSync(path.join(__dirname, 'transport/direct-tls.cjs'))) },
  nodeVersion: process.version, versions, pythonVersions, transport: strictTransport,
  scope: 'Actual installed tool versions and reviewed standard-TLS transport; navigation records actual browser versions, and each unchanged acceptance runner records its own execution outcomes.'
};
assert.equal(result.transportHelper.sha256, gate.verifiedPayloadHashes[result.transportHelper.path]);
const serialized = JSON.stringify(result);
fs.writeFileSync(path.join(output, 'runtime-provenance.json'), serialized + '\n', { flag: 'wx' });
console.log('RUNTIME_PROVENANCE_JSON ' + serialized);
