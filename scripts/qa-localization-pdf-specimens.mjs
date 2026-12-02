#!/usr/bin/env node
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import Module, { createRequire } from "node:module";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument } from "pdf-lib";
import {
  findLanguage,
  inScopeLanguageRegistry,
} from "../lib/global-languages.mjs";

const require = createRequire(import.meta.url);
const argv = (name) => process.argv[process.argv.indexOf(name) + 1];
const flag = (name) => process.argv.includes(name);
if (
  process.env.VERCEL_ENV === "production" ||
  !flag("--synthetic-review") ||
  !["--memory", "--out"].every(flag)
) {
  throw new Error(
    "Use --synthetic-review --memory DIR --out DIR [--locales es,fr,ar,ta,bn,ru,th] [--font-dir DIR]",
  );
}
const memory = path.resolve(argv("--memory"));
const output = path.resolve(argv("--out"));
const fontDir = flag("--font-dir")
  ? argv("--font-dir")
  : "/usr/share/fonts/truetype/noto";
// Resolve the registry's intended script, including Indian editions that differ
// from ICU's most likely script. All font input is local and SHA-bound.
const scriptOverrides = {
  mni: "Mtei",
  brx: "Deva",
  kok: "Deva",
  ks: "Arab",
  sd: "Arab",
  mai: "Deva",
  hne: "Deva",
  mag: "Deva",
  bho: "Deva",
  hinglish: "Latn",
};
const noto = {
  Latn: "",
  Cyrl: "",
  Grek: "",
  Arab: "Arabic",
  Hebr: "Hebrew",
  Deva: "Devanagari",
  Beng: "Bengali",
  Gujr: "Gujarati",
  Guru: "Gurmukhi",
  Knda: "Kannada",
  Mlym: "Malayalam",
  Orya: "Oriya",
  Taml: "Tamil",
  Telu: "Telugu",
  Thai: "Thai",
  Laoo: "Lao",
  Khmr: "Khmer",
  Mymr: "Myanmar",
  Sinh: "Sinhala",
  Armn: "Armenian",
  Geor: "Georgian",
  Ethi: "Ethiopic",
  Thaa: "Thaana",
  Olck: "OlChiki",
  Mtei: "MeeteiMayek",
  Tibt: "Tibetan",
};
const scriptFor = (code) =>
  scriptOverrides[code] ?? new Intl.Locale(code).maximize().script;
const all = flag("--all");
const locales = all
  ? inScopeLanguageRegistry.map((entry) => entry.code)
  : flag("--locales")
    ? [...new Set(argv("--locales").split(","))]
    : ["es", "fr", "ar", "ta", "bn", "ru", "th"];
for (const locale of locales)
  assert.ok(
    inScopeLanguageRegistry.some((entry) => entry.code === locale),
    "Unknown or deferred locale",
  );
const cjk = { "zh-Hans": 2, "zh-Hant": 3, ja: 0, ko: 1 };
function specimenFont(locale, payload, script) {
  if (Object.hasOwn(cjk, locale)) {
    const collection = flag("--cjk-font-collection")
      ? argv("--cjk-font-collection")
      : "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc";
    if (!existsSync(collection)) return;
    const target = path.join(output, locale + "-subset.otf");
    execFileSync("pyftsubset", [
      collection,
      "--font-number=" + cjk[locale],
      "--text=" +
        payload.join("") +
        " 0123456789-°:./ISTNewDelhiAsiaKolkataDraft",
      "--output-file=" + target,
    ]);
    const bytes = readFileSync(target);
    rmSync(target);
    return {
      name: path.basename(collection) + "#" + cjk[locale],
      bytes,
      mime: "font/otf",
    };
  }
  if (!Object.hasOwn(noto, script)) return;
  const name =
    (script === "Tibt" ? "NotoSerif" : "NotoSans") +
    noto[script] +
    "-Regular.ttf";
  const file = path.join(fontDir, name);
  return existsSync(file)
    ? { name, bytes: readFileSync(file), mime: "font/ttf" }
    : undefined;
}

mkdirSync(output, { recursive: true });
const currentCorpusPath = path.join(output, "specimen-source-corpus.json");
execFileSync(
  process.execPath,
  ["scripts/build-localization-corpus.mjs", "--out", currentCorpusPath],
  { stdio: "inherit" },
);
const corpus = JSON.parse(readFileSync(currentCorpusPath, "utf8"));
const sources = new Map(corpus.units.map((unit) => [unit.id, unit]));
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const escaped = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ],
  );
const plainText = (value) =>
  value
    .normalize("NFC")
    .replace(/\p{Cf}/gu, "")
    .replace(/\s+/g, " ")
    .trim();

const ts = require("typescript");
const resolve = Module._resolveFilename;
Module._resolveFilename = function (name, ...args) {
  return resolve.call(
    this,
    name.startsWith("@/") ? path.resolve(name.slice(2)) : name,
    ...args,
  );
};
require.extensions[".ts"] = function (module, filename) {
  module._compile(
    ts.transpileModule(readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText,
    filename,
  );
};
const {
  calculateInternalChart,
} = require("@/lib/astrology/premium-engine/chart");
const input = {
  name: "Synthetic QA",
  dateOfBirth: "1990-01-15",
  timeOfBirth: "10:30",
  latitude: 28.6139,
  longitude: 77.209,
  timezone: "Asia/Kolkata",
  birthPlace: "New Delhi",
};
const chart = calculateInternalChart(input);
assert.ok(
  chart.moon.sign && Number.isFinite(chart.moon.degree),
  "A real engine value is required",
);
const signId = `zodiac.${chart.moon.sign.toLowerCase()}`;
const latinBytes = readFileSync(path.join(fontDir, "NotoSans-Regular.ttf"));
const latin = fontkit.create(latinBytes);
const fontUri = (bytes, mime = "font/ttf") =>
  `data:${mime};base64,${bytes.toString("base64")}`;

const { chromium } = require("playwright");
const launch = () =>
  chromium.launch({
    headless: true,
    ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
      : {}),
  });
let browser;
const results = [],
  skipped = [];
const unavailable = (reason) => {
  const error = new Error(reason);
  error.code = "SPECIMEN_INPUT_UNAVAILABLE";
  throw error;
};
try {
  for (const locale of locales) {
    try {
      const entry = findLanguage(locale);
      if (!existsSync(path.join(memory, locale + ".json")))
        unavailable("No source-bound draft file");
      const draft = JSON.parse(
        readFileSync(path.join(memory, `${locale}.json`), "utf8"),
      );
      assert.equal(draft.locale, locale);
      assert.equal(draft.releaseAuthorized, false);
      const selected = new Map();
      const excluded = [];
      const choose = (id, required = true) => {
        const unit = sources.get(id),
          row = draft.entries?.[id];
        const eligible =
          unit &&
          !Object.hasOwn(draft.conflicts ?? {}, id) &&
          row?.sourceSha256 === unit.sourceSha256 &&
          (row.reviewStatus === "DRAFT_NATIVE_REVIEW_REQUIRED" ||
            (locale === "en" &&
              row.reviewStatus === "SOURCE" &&
              row.text === unit.source)) &&
          typeof row.text === "string" &&
          row.text.trim() &&
          !row.text.includes("\uFFFD");
        if (!eligible) {
          if (required)
            unavailable(`Missing clean source-bound draft for ${id}`);
          excluded.push({ id, reason: "No usable source-bound draft" });
          return undefined;
        }
        selected.set(id, {
          sourceSha256: unit.sourceSha256,
          textSha256: sha256(row.text.trim()),
          reviewStatus: row.reviewStatus,
        });
        return row.text.trim();
      };
      const label = (name, required) =>
        choose(`pdf.kundliServer.${name}`, required);
      const birth = label("birth");
      const date = label("dob");
      const possibleTime = label("tob", false);
      const time =
        possibleTime?.toLocaleLowerCase(locale) ===
        date.toLocaleLowerCase(locale)
          ? undefined
          : possibleTime;
      if (possibleTime && !time) {
        selected.delete("pdf.kundliServer.tob");
        excluded.push({
          id: "pdf.kundliServer.tob",
          reason: "Time label duplicates date label",
        });
      }
      const timezone = label("timezone");
      const moon = label("moonSign");
      const degree = label("degree");
      const sign = choose(signId);
      const payload = [birth, date, time, timezone, moon, degree, sign].filter(
        Boolean,
      );
      const script = scriptFor(locale);
      const font = specimenFont(locale, payload, script);
      if (!font) unavailable("No installed specimen font for " + script);
      const scriptBytes = font.bytes;
      const scriptFont = fontkit.create(scriptBytes);
      for (const text of payload) {
        for (const character of text.replace(/[\s\p{Cf}]/gu, "")) {
          const code = character.codePointAt(0);
          if (
            !scriptFont.hasGlyphForCodePoint(code) &&
            !latin.hasGlyphForCodePoint(code)
          )
            unavailable(
              `Source text needs additional glyph U+${code.toString(16)}`,
            );
        }
      }
      const degrees =
        new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(
          chart.moon.degree,
        ) + "°";
      const expectedFields = [
        ["H1", birth, true],
        ["TH", date, true],
        ["TD", input.dateOfBirth, false],
        ...(time
          ? [
              ["TH", time, true],
              ["TD", input.timeOfBirth, false],
            ]
          : []),
        ["TH", timezone, true],
        ["TD", input.timezone, false],
        ["H2", moon, true],
        ["TH", moon, true],
        ["TD", sign, true],
        ["TH", degree, true],
        ["TD", degrees, false],
      ].map(([role, text, label]) => ({ role, text, label }));
      const row = (labelText, value, direction = "ltr") =>
        `<div role="row"><dt role="rowheader">${escaped(labelText)}</dt><dd role="cell"><bdi dir="${direction}">${escaped(value)}</bdi></dd></div>`;
      const html = `<!doctype html><html lang="${locale}" dir="${entry.direction}"><meta charset="utf-8"><title>Naksharix · ${locale} · draft</title>
      <style>
      @font-face{font-family:DraftScript;src:url(${fontUri(scriptBytes, font.mime)})} @font-face{font-family:DraftLatin;src:url(${fontUri(latinBytes)})}
      @page{size:A4;margin:20mm}html{font-family:DraftScript,DraftLatin,sans-serif;color:#2b2034}body{margin:0}aside{font-family:DraftLatin,sans-serif;border:2px solid #865061;padding:10px 14px;font-size:12px;color:#681d37;background:#fff4e8}
      main{padding-block:24px}h1{font-size:32px;margin:0 0 24px}h2{font-size:24px;margin-block:26px 10px}dl{margin:0}dl>div{display:grid;grid-template-columns:minmax(0,11fr) minmax(0,9fr);gap:14px;border-bottom:1px solid #e9d2b6;padding:14px 4px;font-size:20px}dt,dd{margin:0;overflow-wrap:anywhere}footer{font-family:DraftLatin,sans-serif;margin-top:30px;border-top:1px solid #e9d2b6;padding-top:10px;font-size:11px}
      </style><aside lang="en" dir="ltr"><strong>DRAFT · INTERNAL LANGUAGE REVIEW</strong><br>Synthetic Kundli excerpt · ${selected.size} source-bound strings · Native-language approval pending</aside>
      <main><h1>${escaped(birth)}</h1><dl role="table">${row(date, input.dateOfBirth)}${time ? row(time, input.timeOfBirth) : ""}${row(timezone, input.timezone)}</dl>
      <h2>${escaped(moon)}</h2><dl role="table">${row(moon, sign, entry.direction)}${row(degree, degrees)}</dl></main>
      <footer lang="en" dir="ltr">Selected birth and Moon sections only · ${locale} · ${corpus.corpusSha256.slice(0, 12)}</footer></html>`;
      if (!browser) browser = await launch();
      const page = await browser.newPage();
      await page.route("**/*", (route) => route.abort());
      await page.setContent(html, { waitUntil: "load" });
      const layout = await page.evaluate(async () => {
        await document.fonts.ready;
        const main = document.querySelector("main");
        return {
          fields: Array.from(main.querySelectorAll("h1,h2,dt,dd"), (node) => ({
            role: { H1: "H1", H2: "H2", DT: "TH", DD: "TD" }[node.tagName],
            text: node.textContent,
          })),
          direction: getComputedStyle(main).direction,
          width: main.clientWidth,
          contentWidth: main.scrollWidth,
          localFontLoaded: document.fonts.check("20px DraftScript"),
        };
      });
      assert.deepEqual(layout.direction, entry.direction);
      assert.deepEqual(
        layout.fields,
        expectedFields.map(({ role, text }) => ({ role, text })),
      );
      assert.ok(
        layout.localFontLoaded && layout.contentWidth <= layout.width,
        `${locale} unloaded font or horizontal clipping: ${JSON.stringify(layout)}`,
      );
      const file = path.join(output, `${locale}-kundli-draft-specimen.pdf`);
      await page.pdf({
        path: file,
        preferCSSPageSize: true,
        printBackground: true,
        tagged: true,
      });
      const readingOrder = JSON.parse(
        execFileSync(
          "python3",
          ["scripts/qa-localization-pdf-reading-order.py", file],
          {
            input: JSON.stringify({
              fields: expectedFields,
              direction: entry.direction,
            }),
            encoding: "utf8",
          },
        ),
      );
      const bytes = readFileSync(file);
      const pdf = await PDFDocument.load(bytes);
      assert.equal(pdf.getPageCount(), 1);
      const fontList = execFileSync("pdffonts", [file], { encoding: "utf8" });
      assert.match(fontList, /NotoSans[^\n]*\byes\s+yes\s+yes\b/);
      const extraction = [[], ["-layout"], ["-raw"]].map((mode) => {
        const extracted = plainText(
          execFileSync("pdftotext", [...mode, file, "-"], { encoding: "utf8" }),
        );
        assert.ok(
          !extracted.includes("\uFFFD") &&
            extracted.includes("INTERNAL LANGUAGE REVIEW"),
        );
        const exactLabels = payload.filter((text) =>
          extracted.includes(plainText(text)),
        ).length;
        return {
          mode: mode[0] ?? "default",
          exactLabels,
          labels: payload.length,
        };
      });
      const result = {
        locale,
        direction: entry.direction,
        renderer: "Chromium print",
        readingOrder,
        script,
        fontName: font.name,
        fontSha256: sha256(scriptBytes),
        sourceCorpusSha256: corpus.corpusSha256,
        inputMemoryCorpusSha256: draft.corpusSha256,
        pdfSha256: sha256(bytes),
        pages: 1,
        selected: Object.fromEntries(selected),
        excluded,
        extraction,
        releaseAuthorized: false,
      };
      results.push(result);
      await page.close();
      if (results.length % 10 === 0) {
        await browser.close();
        browser = undefined;
      }
      console.log(
        JSON.stringify({
          locale,
          direction: entry.direction,
          sourceStrings: selected.size,
          extraction,
          excluded,
        }),
      );
    } catch (error) {
      if (!all || error.code !== "SPECIMEN_INPUT_UNAVAILABLE") throw error;
      skipped.push({ locale, reason: error.message });
    }
  }
} finally {
  await browser?.close();
}
writeFileSync(
  path.join(output, "pdf-specimen-evidence.json"),
  JSON.stringify(
    {
      syntheticOnly: true,
      independentApproval: false,
      releaseAuthorized: false,
      requested: locales.length,
      skipped,
      specimens: results,
    },
    null,
    2,
  ) + "\n",
);
console.log(
  JSON.stringify({
    requested: locales.length,
    rendered: results.length,
    skipped: skipped.length,
  }),
);
