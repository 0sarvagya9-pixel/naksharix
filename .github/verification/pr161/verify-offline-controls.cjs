'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const suite = process.argv[2];
assert(['guest', 'navigation', 'a17'].includes(suite));
const root = path.join(process.cwd(), '.qa-acceptance');
const read = relative => JSON.parse(fs.readFileSync(path.join(root, relative), 'utf8'));
if (suite === 'a17') {
  const dom = read('a17-offline-dom/selftest-results.json');
  assert.equal(dom.passed, true);
  assert.equal(dom.fixtureTests.length, 24); assert(dom.fixtureTests.every(row => row.passed));
  assert.equal(dom.guardTests.length, 19); assert(dom.guardTests.every(row => row.passed));
  assert.equal(dom.originalSelfTest.negativeMutationsDetected, 5);
  assert.equal(dom.actualSavedFixture.length, 2); assert.equal(dom.networkRequestsSent, 0);
  const readiness = read('a17-offline-readiness/selftest-results.json');
  assert.equal(readiness.passed, true); assert.equal(readiness.tests.length, 4);
  assert(readiness.tests.every(row => row.passed));
  assert.equal(readiness.networkRequestsAttempted, 0); assert.equal(readiness.networkRequestsSent, 0); assert.equal(readiness.webSocketsAttempted, 0);
  console.log(JSON.stringify({ suite, passed: true, domFixtures: 24, guards: 19, parserNegatives: 5, savedStreamFixtures: 2, readinessFixtures: 4, productionRequests: 0 }));
} else {
  const report = read('offline-qualified-readiness-results.json');
  assert.equal(report.passed, true); assert.equal(report.cases.length, 20);
  assert(report.cases.every(row => row.passed && row.unexpectedRequests.length === 0));
  console.log(JSON.stringify({ suite, passed: true, offlineControls: 20, productionRequests: 0 }));
}
