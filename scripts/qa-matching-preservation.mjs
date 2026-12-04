import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Module, {createRequire} from "node:module";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {sourceLoader} from "./qa-browser-module-loader.mjs";

// Behavioral preservation only. The historical implementation is not an
// independent astrology reference, and this gate never qualifies its rules.
const BASE_COMMIT = "38464f97456db526454a4d80cce711d2c464d83d";
const BASE_SHA256 = "02459d642a75bb1b16d33c5528a4512c90bff892b5463d949216cc3c1ef77e79";
const SOURCE_PATH = "lib/matching/kundli-matching.ts";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const ts = require("typescript");
const loadActualSource = sourceLoader();
const sha256 = bytes => crypto.createHash("sha256").update(bytes).digest("hex");
const git = args => execFileSync("git", args, {cwd: root, maxBuffer: 2 * 1024 * 1024, timeout: 15_000});
let historicalBytes;
try {
  historicalBytes = git(["show", BASE_COMMIT + ":" + SOURCE_PATH]);
} catch (cause) {
  throw new Error("The pinned historical matching blob is required. CI must fetch commit " + BASE_COMMIT + "; this check cannot skip or use the current file as its oracle.", {cause});
}
assert.equal(sha256(historicalBytes), BASE_SHA256, "immutable historical matching source pin");
const currentBytes = fs.readFileSync(path.join(root, SOURCE_PATH));

function loadMatching(bytes, label) {
  const filename = path.join(root, "lib/matching", "__qa_" + label + ".ts");
  const compiled = ts.transpileModule(bytes.toString("utf8"), {
    fileName: filename,
    reportDiagnostics: true,
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}
  });
  assert.equal((compiled.diagnostics ?? []).filter(d => d.category === ts.DiagnosticCategory.Error).length, 0, label + ": valid TypeScript syntax");
  const loaded = new Module(filename);
  loaded.filename = filename;
  loaded.paths = Module._nodeModulePaths(path.dirname(filename));
  // Load the actual shared contract dependency introduced by the current
  // implementation; retain the immutable historical oracle and all assertions.
  const nativeRequire = loaded.require.bind(loaded);
  loaded.require = request => request === "@/lib/astrology/calculation-contract"
    ? loadActualSource(path.join(root, "lib/astrology/calculation-contract.ts"))
    : nativeRequire(request);
  loaded._compile(compiled.outputText, filename);
  assert.equal(typeof loaded.exports.buildPremiumCompatibilityReport, "function");
  return loaded.exports.buildPremiumCompatibilityReport;
}
const historicalBuild = loadMatching(historicalBytes, "historical");
const currentBuild = loadMatching(currentBytes, "current");

const signs = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
const nakshatras = ["Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha", "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"];
const houseVectors = [[3, 5, 6], [1, 3, 5], [1, 2, 3], [1, 2, 4]];
function chart(signIndex, degree, houses) {
  const nakshatra = nakshatras[Math.floor((signIndex * 30 + degree) * 27 / 360)];
  const sensitiveHits = houses.filter(house => [1, 2, 4, 7, 8, 12].includes(house)).length;
  return {
    profile: {name: "Synthetic complete fixture"},
    avakhada: {moonSign: signs[signIndex], nakshatra},
    planetPositions: [{planet: "Moon", degree, sign: signs[signIndex]}],
    doshaAnalysis: {manglik: {marsHouseFromLagna: houses[0], marsHouseFromMoon: houses[1], marsHouseFromVenus: houses[2]}},
    manglikDosha: {present: sensitiveHits > 0, severity: sensitiveHits > 0 ? "Review" : "None", summary: "Synthetic complete three-reference assessment", remedies: []}
  };
}

function normalize(report, requireAvailability) {
  const out = structuredClone(report);
  delete out.reportId;
  delete out.generatedAt;
  if (requireAvailability) {
    assert.equal(out.gunaMilan.available, true, "complete Ashtakoot availability");
    assert.equal(out.manglikComparison.available, true, "complete Manglik availability");
    assert.equal(out.manglikComparison.brideAvailable, true, "complete first-person availability");
    assert.equal(out.manglikComparison.groomAvailable, true, "complete second-person availability");
  }
  delete out.gunaMilan.available;
  for (const key of ["brideManglik", "groomManglik", "nadiDosh", "bhakootDosh"]) {
    if (requireAvailability) assert.equal(out.doshaAnalysis[key].available, true, key + ": complete assessment");
    delete out.doshaAnalysis[key].available;
  }
  for (const key of ["available", "brideAvailable", "groomAvailable"]) delete out.manglikComparison[key];
  return out;
}

function compare(actual, expected, id) {
  assert.deepEqual(normalize(actual, true), normalize(expected, false), id + ": every prior complete-input field is preserved");
}

const cases = [];
for (const language of ["en", "hi", "hinglish"]) {
  for (let signIndex = 0; signIndex < 12; signIndex++) {
    for (const degree of [10, 20]) {
      cases.push({
        id: language + "-sign-" + signIndex + "-degree-" + degree,
        language,
        bride: chart(signIndex, degree, houseVectors[signIndex % 4]),
        groom: chart((signIndex + 5) % 12, 30 - degree, houseVectors[(signIndex + 1) % 4])
      });
    }
  }
  for (let rank = 0; rank < 4; rank++) {
    const bride = chart(rank, 10, houseVectors[rank]);
    cases.push({id: language + "-same-rank-" + rank, language, bride, groom: structuredClone(bride)});
  }
}
assert.equal(cases.length, 84);
assert.equal(new Set(cases.map(c => c.id)).size, 84);
const results = [];
for (const item of cases) {
  const run = build => {
    const bride = structuredClone(item.bride), groom = structuredClone(item.groom);
    const report = build({birthPlace: "Synthetic input"}, {birthPlace: "Synthetic input"}, bride, groom, item.language, "complete-input-preservation");
    assert.deepEqual(bride, item.bride, item.id + ": first input remains unchanged");
    assert.deepEqual(groom, item.groom, item.id + ": second input remains unchanged");
    assert.equal(report.gunaMilan.ashtakoot.length, 8);
    assert.equal(report.gunaMilan.ashtakoot.every(f => f.available === true && typeof f.score === "number" && Number.isFinite(f.score)), true);
    assert.equal(typeof report.gunaMilan.totalScore, "number");
    assert.equal(Number.isFinite(report.gunaMilan.totalScore), true);
    return report;
  };
  const expected = run(historicalBuild), actual = run(currentBuild);
  compare(actual, expected, item.id);
  results.push({id: item.id, actual, expected});
}

// Demonstrate that normalization cannot hide changed scores, diagnoses,
// narrative rules or a false availability assertion.
const control = results[0];
const mutations = [
  ["factor-score", value => {value.gunaMilan.ashtakoot[0].score += 0.1;}],
  ["total-score", value => {value.gunaMilan.totalScore += 1;}],
  ["nadi-finding", value => {value.doshaAnalysis.nadiDosh.present = !value.doshaAnalysis.nadiDosh.present;}],
  ["manglik-comparison", value => {value.manglikComparison.compatible = !value.manglikComparison.compatible;}],
  ["factor-rule", value => {value.gunaMilan.ashtakoot[0].ruleKey = "unexpected-rule";}],
  ["availability", value => {value.gunaMilan.available = false;}]
];
for (const [name, mutate] of mutations) {
  const changed = structuredClone(control.actual);
  mutate(changed);
  assert.throws(() => compare(changed, control.expected, name), undefined, name + ": reject meaningful regression");
}
assert.equal(sha256(fs.readFileSync(path.join(root, SOURCE_PATH))), sha256(currentBytes), "candidate source remains unchanged during check");
console.log("MATCHING_COMPLETE_INPUT_PRESERVATION_PASS", JSON.stringify({
  sourceCommit: git(["rev-parse", "HEAD"]).toString().trim(),
  sourceTree: git(["rev-parse", "HEAD^{tree}"]).toString().trim(),
  sourcePath: SOURCE_PATH,
  sourceSha256: sha256(currentBytes),
  scriptSha256: sha256(fs.readFileSync(fileURLToPath(import.meta.url))),
  historicalCommit: BASE_COMMIT,
  historicalSourceSha256: BASE_SHA256,
  compared: cases.length,
  passed: results.length,
  failed: 0,
  diverseCompleteCases: 72,
  sameRankCases: 12,
  meaningfulRegressionRefusals: mutations.length,
  languages: ["en", "hi", "hinglish"],
  normalizedFields: ["reportId", "generatedAt", "gunaMilan.available", "doshaAnalysis.{brideManglik,groomManglik,nadiDosh,bhakootDosh}.available", "manglikComparison.{available,brideAvailable,groomAvailable}"],
  scope: "Fresh complete-input behavioral comparison against an immutable historical implementation. Not external method qualification, provider/browser proof, or acceptance of any earlier candidate."
}));
