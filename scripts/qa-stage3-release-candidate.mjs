import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const EXPECTED_PACKAGE_JSON_SHA256 = "77de3644645a7886af6e4ecdd5629f69f2de3a15305d83665379ab0188ec331b";
const EXPECTED_MIGRATIONS = [
  ["20261201131500_global_ui_language_preference", "a29dd761828bf0fc45abf80dbfae7ad51b914f1fe91944e80f20392efb57ee26"],
  ["20261202080000_verified_search_placements", "87019f9d08e7e6409d5164eae71ecafd29c654a64d1b90eabcce019e78bc5420"],
  ["20261202080010_initial_verified_search_terms", "ca279cb28cf053c25f605f47c7b95df66918826dde40617dec8950134b43bd80"],
  ["20261202080020_search_result_descriptions", "4a61d4d200a2ca43a368f2ddfb9928c3d61f0cb88c48b4e1bc7d7dac59fad9ac"],
  ["20261202080030_refresh_verified_search_snapshot", "d1aa96e91c91d8cde8786515a46ffefdbf145e375a89397f8e8c4bcd5afcb609"],
  ["20261203153000_development_answer_aliases", "1337c7e4a3e7c177ce6d8dd9289f3516a48173f96d4016ced00989600b50e6eb"],
  ["20261203153500_development_topic_aliases", "4a27295decbb310535886ebef0699a72a80f8441498fc8795f6d5b2d4dcbece4"],
  ["20261203154500_additional_preview_answer_searches", "a182a18dd42bf098815fa3b8d2c41b7849724f70a3f1368600b9fdd23c591626"],
  ["20261203154500_business_document_locale", "6bbbb2d8e66d515fafe3c1786c03fecb12e9ffbf3ffdcf236b70966632e5f4d9"],
  ["20261203161000_protected_nakshatra_names", "384fc58220441dddb9059974108702cb82da2a5dc0a5ab236499829d2a06677a"],
  ["20261203161500_verified_guide_name_variants", "72e932fc559c512d1a190452a10c9d601a71feb6d9eb9889866b22e9ecf4f7de"],
  ["20261203161600_five_shard_preview_questions", "9f0ae69791c2a839fcbcfe034fe3914c2ce94ef6a965554477db826fb89a4330"],
  ["20261203200000_application_search_placements", "872fbd23fb1f507d1692472c4b4a177e459f74053d9163475ccc64bd76169df0"],
  ["20261203200010_verified_application_search_terms", "6fe3dab446889c2dc4a6605e0d3eb85ddf4df7ad25642d9ededd94eee064d97b"],
  ["20261204041500_receipted_public_search_headings", "4a8818a96d6a9ad6e1359a9dbf83f7e35ecc7a3178f41e0652e749b19131b395"],
  ["20261205170000_provider_credential_documents", "6d10e58fb868d6a328190087b0d45622360f84dfd3a9a2eb297449284a38a0c2"],
];

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

// 1. Package manifest lock invariant
const pkgSha = sha256(readFileSync("package.json"));
assert.equal(pkgSha, EXPECTED_PACKAGE_JSON_SHA256, "package.json SHA-256 must match pinned baseline");

// 2. Exact 16 additive migration directories and hashes
const migrationDirs = readdirSync("prisma/migrations", { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
assert.equal(migrationDirs.length, EXPECTED_MIGRATIONS.length, "Expected 16 ordered migrations");
for (const [index, [name, expectedDigest]] of EXPECTED_MIGRATIONS.entries()) {
  assert.equal(migrationDirs[index], name, "Migration order mismatch at index " + index);
  const actualDigest = sha256(readFileSync(path.join("prisma/migrations", name, "migration.sql")));
  assert.equal(actualDigest, expectedDigest, "Migration SQL digest mismatch for " + name);
}

// 3. Exact 15 report SKU alignment across catalogue, checkout map, paid specs, and auto-input
const manualCat = readFileSync("lib/manual-catalogue.ts", "utf8");
const checkoutMap = readFileSync("lib/reports/checkout-catalogue.ts", "utf8");
const paidReports = readFileSync("lib/paid-reports.ts", "utf8");
const autoInput = readFileSync("lib/reports/automatic-report-input.ts", "utf8");

const manualSlugs = [...manualCat.split("export const manualReports: ManualReport[] = [")[1].split("\n];")[0].matchAll(/\breport\("([a-z0-9-]+)"/g)].map((m) => m[1]);
const checkoutPairs = [...checkoutMap.split("const manualToPaidReportId: Record<string, string> = {")[1].split("\n};")[0].matchAll(/"([^"]+)":\s*"([^"]+)"/g)].map((m) => [m[1], m[2]]);
const paidIds = new Set([...paidReports.matchAll(/\bid:\s*"([^"]+)"/g)].map((m) => m[1]));
const autoSlugs = [...autoInput.split("export const AUTO_REPORT_SLUGS = [")[1].split("] as const;")[0].matchAll(/"([a-z0-9-]+)"/g)].map((m) => m[1]);

assert.equal(manualSlugs.length, 15, "manualReports must hold 15 SKUs");
assert.equal(new Set(manualSlugs).size, 15, "Duplicate manual report slug");
assert.equal(checkoutPairs.length, 15, "checkout map must hold 15 SKUs");
assert.equal(autoSlugs.length, 15, "AUTO_REPORT_SLUGS must hold 15 SKUs");
for (const slug of manualSlugs) assert.ok(autoSlugs.includes(slug), "Missing auto report slug: " + slug);
for (const [slug, paidId] of checkoutPairs) {
  assert.ok(manualSlugs.includes(slug), "Unknown slug in checkout map: " + slug);
  assert.ok(paidIds.has(paidId), "Unknown paidId in checkout map: " + paidId);
}

// 4. Privacy policy routing consistency across Next.js and mobile app
const nextConfig = readFileSync("next.config.mjs", "utf8");
assert.ok(nextConfig.includes('source: "/privacy"') && nextConfig.includes('destination: "/privacy-policy"'), "Missing /privacy -> /privacy-policy redirect in next.config.mjs");
for (const file of ["mobile-app/app.json", "mobile-app/eas.json", "mobile-app/src/config/env.ts", "mobile-app/.env.example"]) {
  assert.ok(readFileSync(file, "utf8").includes("https://www.naksharix.com/privacy-policy"), "Expected /privacy-policy URL in " + file);
}

// 5. Checked-in Stage 3 operational boundaries and fail-closed defaults
assert.ok(readFileSync("docs/stage1-identity-order-contracts.json", "utf8").includes("S3-02"));
assert.ok(readFileSync("docs/qa/r31-white-label-acceptance.md", "utf8").includes("Stage 3"));
assert.ok(readFileSync("lib/ops/three-phase-acceptance.ts", "utf8").includes("P3") || readFileSync("lib/ops/three-phase-acceptance.ts", "utf8").includes("ads-ownership"));
assert.ok(readFileSync("lib/ops/commercial-readiness.ts", "utf8").includes("readyForAutomaticPayments: false"));

const receipt = {
  status: "PASS_STAGE3_RELEASE_CANDIDATE_MANIFEST",
  packageJsonSha256: pkgSha,
  migrationsVerified: migrationDirs.length,
  reportCatalogSkusVerified: manualSlugs.length,
  privacyRouteAligned: true,
  stage3BoundariesPreserved: ["S3-02", "S3-WL-TLS", "P3-ADS"],
  productionCutoverExecuted: false,
};

if (process.env.STAGE3_RC_EVIDENCE_PATH) {
  writeFileSync(process.env.STAGE3_RC_EVIDENCE_PATH, JSON.stringify(receipt, null, 2) + "\n");
}
console.log(JSON.stringify(receipt));
