import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const LEDGER_SHA256 = "0504a9e52d6ab924568ab8c34750b6e0a4beaacd45d5788ad3605a8e2a63d099";
export const strengthEvidenceDigest = value => crypto.createHash("sha256").update(value).digest("hex");
export const stableStrengthEvidence = value => JSON.stringify(value, (_key, item) =>
  item && typeof item === "object" && !Array.isArray(item)
    ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) : item);

export function loadReviewedStrengthLedger(root = process.cwd()) {
  const bytes = fs.readFileSync(path.join(root, "fixtures/astrology/strength-method-adjudications.json"));
  assert.equal(strengthEvidenceDigest(bytes), LEDGER_SHA256, "ADJUDICATION_LEDGER_CHANGED");
  return JSON.parse(bytes);
}

/** This is a second gate. It never changes the raw comparator or its exit2.
 * A new source, row, profile or discrepancy requires a new independent review. */
export function qualifyReviewedStrengthMethod(report, options = {}) {
  const root = options.root ?? process.cwd();
  const readSource = relative => fs.readFileSync(path.join(root, relative));
  const ledger = loadReviewedStrengthLedger(root);
  assert.equal(report.schemaVersion, 1, "REFERENCE_SCHEMA");
  assert.equal(report.originalToleranceVirupas, 0.25, "ORIGINAL_TOLERANCE");
  assert.equal(report.qualification, "BLOCKED", "RAW_PARITY_STATUS_CHANGED");
  assert.equal(report.publicEnabled, false, "PUBLIC_ACTIVATION");
  assert.equal(report.expertCertified, false, "EXPERT_APPROVAL");
  assert.deepEqual(Object.keys(report.sourceHashes).sort(), Object.keys(ledger.currentSourcePins).sort(), "SOURCE_SET_CHANGED");
  for (const [relative, expected] of Object.entries(ledger.currentSourcePins)) {
    assert.equal(report.sourceHashes[relative], expected, `REPORT_SOURCE_CHANGED ${relative}`);
    assert.equal(strengthEvidenceDigest(readSource(relative)), expected, `CURRENT_SOURCE_CHANGED ${relative}`);
  }
  for (const [relative, expected] of Object.entries(ledger.currentConsumerPins))
    assert.equal(strengthEvidenceDigest(readSource(relative)), expected, `CONSUMER_SOURCE_CHANGED ${relative}`);
  assert.equal(strengthEvidenceDigest(stableStrengthEvidence(report.comparisons)), ledger.referenceProjectionSha256, "ORIGINAL_REFERENCE_PROJECTION_CHANGED");
  const reviewed = new Map(ledger.reviewedRows.map(row => [row.id, row]));
  assert.equal(reviewed.size, 194, "REVIEWED_ROW_SET");
  let compared = 0, passed = 0, primary = 0, inherited = 0;
  for (const comparison of report.comparisons) {
    const result = comparison.result;
    assert.equal(result.toleranceVirupas, 0.25, "ROW_TOLERANCE");
    assert.equal(result.unattributedDiscrepancies, 0, "UNATTRIBUTED_DIFFERENCE");
    assert.equal(result.inconsistentSums, 0, "INCONSISTENT_SUM");
    assert.equal(result.numericalParity, false, "RAW_PARITY_CHANGED");
    assert.equal(result.publicEnabled, false, "ROW_PUBLIC_ACTIVATION");
    assert.equal(result.expertCertified, false, "ROW_EXPERT_APPROVAL");
    const raw = new Map(result.rows.map(row => [row.id, row]));
    assert.equal(raw.size, 97, "DUPLICATE_OR_MISSING_ROW");
    function roots(id, visiting = new Set()) {
      assert.ok(!visiting.has(id), "DEPENDENCY_CYCLE");
      const row = raw.get(id);assert.ok(row, "MISSING_DEPENDENCY");
      if (row.pass) return [];
      if (row.disposition === "primary") return [`${comparison.date}/${id}`];
      assert.equal(row.disposition, "inherited", "UNREVIEWED_DISPOSITION");
      assert.ok(row.dependencies.length, "EMPTY_INHERITED_DEPENDENCIES");
      const next = new Set(visiting).add(id);
      return [...new Set(row.dependencies.flatMap(dep => roots(dep, next)))].sort();
    }
    for (const row of result.rows) {
      const id = `${comparison.date}/${row.id}`, approval = reviewed.get(id);
      assert.ok(approval, "MISSING_REVIEWED_ROW");
      assert.equal(strengthEvidenceDigest(stableStrengthEvidence(row)), approval.rawRowSha256, `ORIGINAL_ROW_CHANGED ${id}`);
      assert.equal(row.pass, approval.rawPass, "RAW_PASS_CHANGED");
      const actualRoots = roots(row.id);
      assert.deepEqual(actualRoots, [...approval.rootIds].sort(), `ROOT_LINEAGE_CHANGED ${id}`);
      compared++;
      if (row.pass) {
        passed++;assert.equal(approval.adjudicationAccepted, false, "PASS_RECLASSIFIED");
      } else {
        assert.equal(approval.adjudicationAccepted, true, `UNQUALIFIED_DIFFERENCE ${id}`);
        for (const rootId of actualRoots) assert.equal(reviewed.get(rootId)?.adjudicationAccepted, true, "UNQUALIFIED_ROOT");
        assert.ok(actualRoots.length, "UNEXPLAINED_DIFFERENCE");
        if (row.disposition === "primary") primary++; else inherited++;
      }
    }
  }
  assert.deepEqual({compared, passed, failed:compared-passed, primary, inherited}, ledger.originalCounts, "ORIGINAL_COUNTS_CHANGED");
  return {
    schemaVersion:1, status:"QUALIFIED_NAMED_METHOD_WITH_RETAINED_REFERENCE_DIFFERENCES",
    contractVersion:ledger.contractVersion, profileId:ledger.profileId,
    sourceCommit:report.sourceCommit, ledgerSha256:LEDGER_SHA256,
    raw:{compared,passed,failed:compared-passed,toleranceVirupas:0.25,qualification:"BLOCKED",strictParityPassed:false},
    adjudication:{primaryPositional:4,primaryMotion:6,inherited:40,unresolved:0,reviews:ledger.reviews},
    sourcePinsChecked:Object.keys(ledger.currentSourcePins).length,
    consumerPinsChecked:Object.keys(ledger.currentConsumerPins).length,
    publicEnabled:false,expertCertified:false,
    scope:"Original two reference cases, named conventions and exact reviewed lineage; no publisher-method identification or predictive certification."
  };
}
