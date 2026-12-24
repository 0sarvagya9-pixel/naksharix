import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import Module, { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const resolve = Module._resolveFilename;
const load = Module._load;
Module._resolveFilename = function (name, ...args) {
  return resolve.call(this, name.startsWith("@/") ? path.resolve(name.slice(2)) : name, ...args);
};
Module._load = function (name, ...args) {
  return name === "server-only" ? {} : load.call(this, name, ...args);
};
require.extensions[".ts"] = function (mod, file) {
  const result = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  mod._compile(result.outputText, file);
};

process.env.ASTROLOGY_PROVIDER = "own_engine";

const { AUTO_REPORT_SLUGS, checkNewReportInputs } = require("@/lib/reports/automatic-report-input");
const { reportIntakeScope } = require("@/lib/reports/public-intake");
const { assembleAutomaticPaidReport } = require("@/lib/reports/automatic-report-content");
const { generatePremiumReportPdf } = require("@/lib/reports/premium-report-generation-service");
const { getManualReportCheckout } = require("@/lib/reports/checkout-catalogue");
const { PDFDocument } = require("pdf-lib");

assert.equal(AUTO_REPORT_SLUGS.length, 15, "Expected exact 15 automatic paid report types");

const primaryProfile = {
  name: "Asha Mehra",
  gender: "female",
  dateOfBirth: "1992-05-18",
  timeOfBirth: "08:15",
  birthPlace: "Delhi, India",
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 5.5,
};
const partnerProfile = {
  name: "Robin Ellis",
  gender: "male",
  dateOfBirth: "1987-07-05",
  timeOfBirth: "14:40",
  birthPlace: "London, United Kingdom",
  latitude: 51.5074,
  longitude: -0.1278,
  timezone: 1,
};
const now = new Date("2026-11-26T12:00:00Z");

const results = [];
const birthChartSnapshots = [];

for (const slug of AUTO_REPORT_SLUGS) {
  const scope = reportIntakeScope(slug);
  const checkout = getManualReportCheckout(slug);
  assert.ok(checkout && Number.isSafeInteger(checkout.amount) && checkout.amount > 0, "Missing canonical checkout mapping for " + slug);

  const birth = scope.dateNameOnly
    ? { name: primaryProfile.name, dateOfBirth: primaryProfile.dateOfBirth }
    : scope.babyName
      ? { ...primaryProfile, dateOfBirth: "2026-11-03" }
      : primaryProfile;

  const extra = { confirmed: true };
  if (!scope.dateNameOnly) extra.birthZone = "Asia/Kolkata";
  if (scope.babyName) extra.guardianPermission = true;
  if (scope.romanName) extra.romanName = primaryProfile.name;
  if (scope.candidateNames) extra.candidateNames = ["Aasha Mehra", "Asha Mira"];
  if (scope.couple) {
    extra.partner = partnerProfile;
    extra.partnerPermission = true;
    extra.partnerZone = "Europe/London";
  }

  assert.equal(checkNewReportInputs(slug, birth, extra).ok, true, "Input validation failed for " + slug);

  const question = scope.babyName
    ? "Which proposed name matches the traditional birth syllable?"
    : "What practical actions should guide my planning?";

  const run1 = await assembleAutomaticPaidReport({ slug, birth, extra, question, language: "en", now });
  const run2 = await assembleAutomaticPaidReport({ slug, birth, extra, question, language: "en", now });

  const digest1 = createHash("sha256").update(JSON.stringify(run1.content)).digest("hex");
  const digest2 = createHash("sha256").update(JSON.stringify(run2.content)).digest("hex");
  assert.equal(digest1, digest2, "Non-deterministic report content for " + slug);
  assert.equal(run1.title, run2.title, "Title mismatch across identical inputs for " + slug);

  if (!scope.dateNameOnly && !scope.babyName) {
    const birthSection = run1.content.sections.find((section) => section.key === "birth");
    if (birthSection?.data?.ascendant && birthSection?.data?.moonSign && birthSection?.data?.nakshatra && birthSection?.data?.sunSign) {
      birthChartSnapshots.push({
        slug,
        ascendant: birthSection.data.ascendant,
        moonSign: birthSection.data.moonSign,
        nakshatra: birthSection.data.nakshatra,
        sunSign: birthSection.data.sunSign,
      });
    }
  }

  const requestId = "stage3-qual-" + slug;
  const pdfResult = await generatePremiumReportPdf({
    requestId,
    templateId: slug,
    status: "ready_for_generation",
    content: run1.content,
    automatedInputValidated: true,
    reportTitle: run1.title,
    customerName: primaryProfile.name,
    language: "en",
  });

  assert.equal(pdfResult.generated, true, "PDF generation failed for " + slug);
  assert.ok(pdfResult.bytes && pdfResult.bytes.length > 5000, "Unexpectedly tiny PDF output for " + slug);
  const pdfDoc = await PDFDocument.load(pdfResult.bytes);
  const pageCount = pdfDoc.getPageCount();
  assert.ok(pageCount >= 4 && pageCount <= 30, "Out-of-bounds page count for " + slug + ": " + pageCount);
  assert.ok((pdfDoc.getTitle() ?? "").endsWith(requestId), "PDF metadata title missing requestId for " + slug);

  results.push({
    slug,
    paidId: checkout.id,
    amountInr: checkout.amount,
    deterministicDigest: digest1,
    pages: pageCount,
    pdfBytes: pdfResult.bytes.length,
    sectionCount: run1.content.sections.length,
  });
}

assert.ok(birthChartSnapshots.length >= 10, "Expected >=10 adult birth-chart reports for cross-report calculation parity");
const baselineChart = birthChartSnapshots[0];
for (const snap of birthChartSnapshots) {
  assert.equal(snap.ascendant, baselineChart.ascendant, "Lagna mismatch between " + baselineChart.slug + " and " + snap.slug);
  assert.equal(snap.moonSign, baselineChart.moonSign, "Moon sign mismatch between " + baselineChart.slug + " and " + snap.slug);
  assert.equal(snap.nakshatra, baselineChart.nakshatra, "Nakshatra mismatch between " + baselineChart.slug + " and " + snap.slug);
  assert.equal(snap.sunSign, baselineChart.sunSign, "Sun sign mismatch between " + baselineChart.slug + " and " + snap.slug);
}

const receipt = {
  status: "PASS_STAGE3_15_REPORTS_QUALIFICATION",
  reportsQualified: results.length,
  deterministicMatches: results.length,
  crossReportBirthChartsVerified: birthChartSnapshots.length,
  crossReportConsistent: true,
  independentHumanExpertCertified: false,
  reports: results,
};

if (process.env.STAGE3_15_REPORTS_EVIDENCE_PATH) {
  writeFileSync(process.env.STAGE3_15_REPORTS_EVIDENCE_PATH, JSON.stringify(receipt, null, 2) + "\n");
}
console.log(JSON.stringify({
  status: receipt.status,
  reportsQualified: receipt.reportsQualified,
  deterministicMatches: receipt.deterministicMatches,
  crossReportBirthChartsVerified: receipt.crossReportBirthChartsVerified,
  crossReportConsistent: receipt.crossReportConsistent,
  independentHumanExpertCertified: receipt.independentHumanExpertCertified,
}));
