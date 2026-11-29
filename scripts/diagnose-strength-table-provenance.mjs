#!/usr/bin/env node
/**
 * Read-only independent audit of literal classical product-table precision.
 * No production imports or fitted constants. The original 0.25 gate and
 * expected values remain authoritative. Exit 0 means this diagnostic ran.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const repository = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = {
  motion: 'fixtures/astrology/motional-reference-diagnostic-inputs.json',
  tables: 'fixtures/astrology/raman-literal-product-audit.json',
  original: 'fixtures/astrology/published-classical-comparison.json',
  positions: 'fixtures/astrology/position-strength-crosschecks.json',
};
const bytes = Object.fromEntries(Object.entries(files).map(([k, f]) => [k, fs.readFileSync(path.join(repository, f))]));
const data = Object.fromEntries(Object.entries(bytes).map(([k, b]) => [k, JSON.parse(b)]));
const tolerance = data.motion.toleranceVirupas;
assert.equal(tolerance, 0.25);
assert.equal(data.tables.admission.replacementExpectedValues, false);

const DAY = 86400000, MERIDIAN = 76 * 240000;
const epoch = Date.UTC(1900, 0, 1) - MERIDIAN;
const revolutions = {Sun: 4320000, Mars: 2296832, Jupiter: 364220, Saturn: 146568, Mercury: 17937060, Venus: 7022376};
const epochPositions = {Sun: 257.4568, Mars: 270.22, Jupiter: 220.04, Saturn: 236.74, Mercury: 164, Venus: 328.51};
const rates = Object.fromEntries(Object.entries(revolutions).map(([p, r]) => [p, r * 360 / 1577917828]));
const grahas = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
const norm = x => ((x % 360) + 360) % 360;
const signed = (a, b) => norm(a - b + 180) - 180;
const inner = p => p === 'Mercury' || p === 'Venus';
const dms = ([s, d, m, a]) => (s - 1) * 30 + d + m / 60 + a / 3600;
function corrected(planet, value, year) {
  const t = year - 1900;
  return norm(value + epochPositions[planet] + (planet === 'Jupiter' ? -3.33 - 0.0067 * t :
    planet === 'Saturn' ? 5 + 0.001 * t : planet === 'Mercury' ? 6.67 - 0.00133 * t :
      planet === 'Venus' ? -5 - 0.0001 * t : 0));
}
function result(values, planet, trueLongitude) {
  const mean = inner(planet) ? values.Sun : values[planet];
  const apogee = inner(planet) ? values[planet] : values.Sun;
  const meanTrueDelta = signed(trueLongitude, mean);
  assert.notEqual(Math.abs(meanTrueDelta), 180, 'Antipodal midpoint has no unique short arc.');
  const midpoint = norm(mean + meanTrueDelta / 2), signedKendra = signed(apogee, midpoint);
  return {mean, apogee, trueLongitude, midpoint, signedKendra, virupas: Math.abs(signedKendra) / 3};
}

const productInconsistencies = [];
const charts = data.tables.charts.map(chart => {
  const account = data.motion.accounts.find(a => a.date === chart.date);
  assert.ok(account);
  const milliseconds = new Date(account.utc).getTime(), days = (milliseconds - epoch) / DAY;
  const year = new Date(milliseconds + MERIDIAN).getUTCFullYear();
  assert.equal(Math.floor(days), chart.integerDays);
  const digits = data.tables.productOrder.map(scale => Math.floor(days / scale) % 10);
  assert.deepEqual(digits, chart.digits);
  const fraction = days - Math.floor(days);
  const exact = Object.fromEntries(Object.keys(rates).map(p => [p, corrected(p, rates[p] * days, year)]));
  const literal = Object.fromEntries(Object.keys(rates).map(p => [p, corrected(p,
    chart.products[p].reduce((a, b) => a + b, 0) + fraction * data.tables.printedOneDayProduct[p], year)]));
  for (const planet of Object.keys(rates)) chart.products[planet].forEach((printed, i) => {
    const scale = data.tables.productOrder[i], digit = digits[i];
    const exactProduct = norm(rates[planet] * scale * digit);
    // Sun and Mars tens are derived from their printed unit column.
    const precision = planet === 'Sun' ? (scale === 10 ? 0.001 : 0.0001) :
      planet === 'Mars' ? (scale === 10 ? 0.01 : scale === 1 ? 0.001 : 0.01) : 0.01;
    if (Math.abs(signed(printed, exactProduct)) > precision + 1e-9) productInconsistencies.push({
      date: chart.date, planet, days: scale * digit, printed, rateProduct: exactProduct,
      delta: signed(printed, exactProduct), fullPrintedUnit: precision,
      disposition: 'Not explained by the stated precision; retained literally, not corrected or admitted.'
    });
  });
  const publishedPositions = chart.date === data.original.birth.date ? data.original.positionsDms :
    data.positions.software.find(s => s.name === 'Dhruv Astro Software 2025').positionsDms;
  const rows = account.rows.map(row => {
    const baseline = result(exact, row.planet, row.trueLongitude);
    assert.ok(Math.abs(baseline.virupas - row.baseline.virupas) < 1e-8, 'Independent baseline reproduced.');
    const printedTrue = dms(publishedPositions[grahas.indexOf(row.planet) + 1]);
    const sourcePositionOnly = result(exact, row.planet, printedTrue);
    const literalResult = result(literal, row.planet, row.trueLongitude);
    const bounds = data.tables.fullUnitRoundingOrTruncationBoundDegrees;
    const precisionBound = (inner(row.planet) ? bounds[row.planet] + bounds.Sun / 2 : bounds.Sun + bounds[row.planet] / 2) / 3;
    // Also allow switching to the independent report's printed longitude and a
    // conservative full arcsecond of coordinate transcription precision.
    const coordinateBound = Math.abs(signed(printedTrue, row.trueLongitude)) / 6 + 1 / 21600;
    const totalBound = precisionBound + coordinateBound;
    const meanBound = inner(row.planet) ? bounds.Sun : bounds[row.planet];
    assert.ok(180 - Math.abs(signed(row.trueLongitude, baseline.mean)) > meanBound + coordinateBound * 6,
      'The precision interval cannot cross the ambiguous midpoint branch.');
    const delta = baseline.virupas - row.expected, pass = Math.abs(delta) <= tolerance;
    const sign = Math.sign(baseline.signedKendra);
    const nearestBranchCorrection = sign * 3 * row.expected - baseline.signedKendra;
    return {
      planet: row.planet, expected: row.expected, baseline, delta, pass,
      literal: {...literalResult, delta: literalResult.virupas - row.expected, pass: Math.abs(literalResult.virupas - row.expected) <= tolerance},
      sourcePositionOnly: {virupas: sourcePositionOnly.virupas, delta: sourcePositionOnly.virupas - row.expected},
      ordinaryPrecisionBoundVirupas: precisionBound,
      sourceCoordinateAndPrecisionBoundVirupas: totalBound,
      possibleWithinOriginalGateByPrecisionAlone: Math.abs(delta) - totalBound <= tolerance,
      requiredCombinedIntermediateCorrectionDegrees: {
        expression: 'delta(apogee) - delta(mean)/2 with baseline true longitude fixed; nearest folded branch only',
        centre: nearestBranchCorrection,
        interval: [nearestBranchCorrection - 3 * tolerance, nearestBranchCorrection + 3 * tolerance],
        identifiedPublisherInputs: false,
      }
    };
  });
  return {date: chart.date, utc: account.utc, days, correctionYear: year, exactMeans: exact, literalMeans: literal, rows};
});

const all = charts.flatMap(c => c.rows), failures = all.filter(r => !r.pass);
assert.equal(all.length, 10);
assert.equal(failures.length, 6);
assert.ok(failures.every(r => !r.possibleWithinOriginalGateByPrecisionAlone));
const report = {
  schemaVersion: 1, generatedAt: new Date().toISOString(),
  frozenMotionalBaselineCommit: data.motion.baselineCommit,
  originalToleranceVirupas: tolerance, qualification: 'BLOCKED', publicEnabled: false, expertCertified: false,
  sourceHashes: Object.fromEntries(Object.entries(bytes).map(([k, b]) => [files[k], crypto.createHash('sha256').update(b).digest('hex')])),
  summary: {motionCells: all.length, baselinePassed: all.filter(r => r.pass).length, literalProductsPassed: all.filter(r => r.literal.pass).length,
    baselineFailed: failures.length, failuresExplainedByOrdinaryPrecision: failures.filter(r => r.possibleWithinOriginalGateByPrecisionAlone).length},
  productInconsistencies, charts,
  limitations: [
    'The literal-table experiment preserves inconsistent printed entries and is not an admitted algorithm.',
    'The precision envelope covers ordinary printed rounding/truncation, not undocumented model choices or typographical errors.',
    'The correction intervals constrain a combination of means/apogees; they do not reconstruct either publisher intermediate uniquely.',
    'This diagnostic cannot close P0-06/A21, replace the original 194 comparisons, grant expert approval, or activate public strength.'
  ]
};
const outputPath = process.argv[2] ?? path.join(tmpdir(), 'naksharix-strength-table-provenance.json');
fs.writeFileSync(outputPath, JSON.stringify(report, null, 2) + '\n');
console.log('STRENGTH_TABLE_PROVENANCE', JSON.stringify({...report.summary, qualification: report.qualification,
  productInconsistencies: productInconsistencies.map(r => ({date: r.date, planet: r.planet, days: r.days, printed: r.printed, rateProduct: r.rateProduct})),
  outputPath}));
