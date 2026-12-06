import assert from "node:assert/strict";
import fs from "node:fs";

/** A disjoint primary worked example; never changes the vendor acceptance rows. */
export function verifyPublishedMotionalExample(calculateMotionalEpochCandidate, toleranceVirupas) {
  const fixture = JSON.parse(fs.readFileSync("fixtures/astrology/published-jain-motional-example-1951.json", "utf8"));
  assert.equal(toleranceVirupas, 0.25, "retain the original strength tolerance");
  const actual = calculateMotionalEpochCandidate(new Date(fixture.input.utc), fixture.input.trueLongitudes);
  assert.ok(actual, "the primary worked example must be calculable");
  assert.equal(actual.publicEnabled, false);
  assert.equal(actual.verified, false);
  assert.equal(actual.epoch.publicEnabled, false);
  assert.equal(actual.epoch.verified, false);
  assert.deepEqual(actual.rows.map(row => row.planet), ["Mars", "Mercury", "Jupiter", "Venus", "Saturn"]);
  const rows = actual.rows.map(row => {
    const expected = fixture.published.virupas[row.planet];
    assert.equal(typeof expected, "number");
    assert.ok(Number.isFinite(row.virupas), row.planet + ": finite strength");
    const deltaVirupas = row.virupas - expected;
    assert.ok(Math.abs(deltaVirupas) <= toleranceVirupas, row.planet + ": independent primary motion reference");
    return {
      planet: row.planet, actualVirupas: row.virupas, expectedVirupas: expected, deltaVirupas,
      meanDeltaDegrees: row.mean - fixture.published.means[row.planet],
      apexDeltaDegrees: row.seeghrocha - fixture.published.apexes[row.planet]
    };
  });
  // Mean/apex deltas and the book's rounded elapsed day are diagnostics, with
  // no invented acceptance threshold and no replacement by published inputs.
  return {
    scope: "SUPPLEMENTAL_PRIMARY_WORKED_EXAMPLE",
    source: fixture.source.url, sourcePdfSha256: fixture.source.pdfSha256,
    date: fixture.input.utc, compared: rows.length, passed: rows.length,
    toleranceVirupas, maxAbsDeltaVirupas: Math.max(...rows.map(row => Math.abs(row.deltaVirupas))),
    elapsedDayDelta: actual.epoch.days - fixture.input.printedElapsedDays, rows,
    original194CellGateUnchanged: true, vendorMethodsIdentified: false,
    publicEnabled: false, expertCertified: false
  };
}
