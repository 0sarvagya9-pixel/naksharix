import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import Module, { createRequire } from "node:module";
import { PDFArray, PDFDocument, PDFRawStream, decodePDFRawStream } from "pdf-lib";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const resolve = Module._resolveFilename;
const load = Module._load;
let compareUnmodifiedDrawing = false;
Module._resolveFilename = function (name, ...args) {
  return resolve.call(this, name.startsWith("@/") ? path.resolve(name.slice(2)) : name, ...args);
};
Module._load = function (name, ...args) {
  if (compareUnmodifiedDrawing && name === "@/lib/pdf/indic-actual-text") {
    return { preserveIndicActualText: async (bytes) => bytes };
  }
  return load.call(this, name, ...args);
};
require.extensions[".ts"] = function (module, file) {
  module._compile(ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true
  } }).outputText, file);
};

const { renderBundledKundliPdf } = require("@/lib/pdf/kundli-renderer");
const { normalizeKundliPdfData } = require("@/lib/kundli/pdf-data");
const { calculateVimshottariDasha } = require("@/lib/astrology/core-calculations");
const instant = new Date("1990-01-15T05:00:00.000Z");
const calculation = calculateVimshottariDasha([{ planet: "Moon", sign: "Aries", absoluteLongitude: 12 }], instant, "hi", instant);
assert.ok(calculation.currentPratyantar);
const marker = "Synthetic परीक्षा, कि कक्षा कर्म";
const data = normalizeKundliPdfData({
  profile: { name: marker }, calculatedDasha: calculation, vimshottariDasha: calculation.mahadashas,
  birthDetails: { dateOfBirth: "1990-01-15", timeOfBirth: "10:30", birthPlace: "Delhi, India", latitude: 28.6, longitude: 77.2, timezone: "Asia/Kolkata" },
  planetPositions: [{ planet: "Sun", sign: "Capricorn", house: 10, degree: 12.345 }]
});

async function drawings(bytes) {
  const document = await PDFDocument.load(bytes, { updateMetadata: false });
  return document.getPages().map((page) => {
    const current = page.node.Contents();
    assert.ok(current instanceof PDFRawStream || current instanceof PDFArray && current.size() === 1);
    const stream = current instanceof PDFRawStream ? current : current.lookup(0, PDFRawStream);
    return Buffer.from(decodePDFRawStream(stream).decode()).toString("latin1");
  });
}

const marked = /\/Span << \/ActualText <FEFF([\dA-F]+)> >> BDC\n(BT\n[\s\S]*?\nET)\nEMC/g;
const terms = ["जन्म विवरण", "कुंडली रिपोर्ट", "विंशोत्तरी दशा", "प्रत्यंतर दशा", "कर्म"];
const result = [];
let popplerAvailable = true;
try { execFileSync("pdftotext", ["-v"], { stdio: "ignore" }); }
catch (error) {
  if (error.code !== "ENOENT") throw error;
  popplerAvailable = false;
}

for (const type of ["FREE", "PREMIUM"]) {
  compareUnmodifiedDrawing = true;
  const baseline = await renderBundledKundliPdf(data, "hi", type);
  compareUnmodifiedDrawing = false;
  const candidate = await renderBundledKundliPdf(data, "hi", type);
  const rendered = await drawings(candidate);
  const marks = rendered.flatMap((page) => [...page.matchAll(marked)]);
  assert.ok(marks.length > 100, `Expected logical marked text across the ${type} PDF`);
  const logical = marks.map((part) => Buffer.from(part[1], "hex").swap16().toString("utf16le")).join("\n");
  for (const term of terms) assert.ok(logical.includes(term), `Missing logical ${type} term ${term}`);
  assert.deepEqual(rendered.map((page) => page.replace(marked, "$2")), await drawings(baseline), `${type} positioned glyph drawing changed`);
  if (popplerAvailable) {
    for (const mode of [[], ["-layout"], ["-raw"]]) {
      const extract = (bytes) => execFileSync("pdftotext", [...mode, "-", "-"], { input: bytes, encoding: "utf8" });
      assert.ok(!extract(baseline).includes("जन्म विवरण"), `Unmodified ${type} fixture no longer reproduces the text-order failure`);
      const fixed = extract(candidate);
      for (const term of terms) assert.ok(fixed.includes(term), `Could not extract ${type} term ${term} in ${mode.join(" ") || "default"}`);
      for (const utc of [calculation.currentPratyantar.startsAt, calculation.currentPratyantar.endsAt]) assert.ok(fixed.includes(utc), "Missing exact Pratyantar UTC boundary");
      assert.ok(fixed.includes("10:30"), `${type} birth data changed`);
    }
  }
  if (process.env.KUNDLI_PDF_QA_ARTIFACT_DIR) {
    writeFileSync(path.join(process.env.KUNDLI_PDF_QA_ARTIFACT_DIR, `${type.toLowerCase()}-before.pdf`), baseline);
    writeFileSync(path.join(process.env.KUNDLI_PDF_QA_ARTIFACT_DIR, `${type.toLowerCase()}-after.pdf`), candidate);
  }
  result.push({ type, pages: rendered.length, repairedRuns: marks.length, identicalDrawing: true, popplerModes: popplerAvailable ? 3 : 0 });
}
console.log("KUNDLI_HINDI_PDF_ACTUAL_TEXT_PASS " + JSON.stringify(result));
