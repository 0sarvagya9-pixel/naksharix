import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";
import { captureNumerologyReadingSources } from "./localization-seo-source.mjs";

const require = createRequire(import.meta.url), root = process.cwd(), cache = new Map();
function load(file) {
  file = path.resolve(file);
  if (!path.extname(file)) file += fs.existsSync(file + ".ts") ? ".ts" : ".tsx";
  if (cache.has(file)) return cache.get(file);
  assert.ok(file.startsWith(root + path.sep));
  const result = { exports: {} };
  cache.set(file, result.exports);
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  new Function("require", "module", "exports", code)(name => {
    if (["react/jsx-runtime", "react", "next/link", "clsx", "tailwind-merge"].includes(name)) return require(name);
    return load(name.startsWith("@/") ? path.join(root, name.slice(2)) : path.resolve(path.dirname(file), name));
  }, result, result.exports);
  return result.exports;
}
const { publicSearchCatalogue } = load("lib/search/public-catalogue.ts");
const { searchPublicEntries } = load("lib/search/public-search.ts");
const { horoscopePageConfig, numerologyOptions } = load("lib/horoscope/constants.ts");
const { numerologyMonthlyGuide } = load("lib/numerology/reading-guide.ts");
const { NumerologyReadingGuide } = load("components/seo/numerology-reading-guide.tsx");
const { renderToStaticMarkup } = require("react-dom/server");
const { createElement } = require("react");
const page = horoscopePageConfig["numerology-monthly"], catalogue = publicSearchCatalogue([]);
const entry = catalogue.find(row => row.href === page.path);
assert.ok(entry, "The actual monthly number page must be discoverable");
assert.equal(catalogue.filter(row => row.href === page.path).length, 1);
assert.deepEqual(entry.title, page.titles);
assert.equal(entry.description.en, page.metadata.description);
for (const locale of ["en", "hi", "hinglish"]) {
  assert.equal(searchPublicEntries(catalogue, page.titles[locale], locale)[0]?.href, page.path);
}
for (const query of ["Numerology Monthly Horoscope guaranteed lottery", "Numerology Monthly Horoscope personal birth time", "Numerology Monthly Horoscope 2037"]) {
  assert.ok(!searchPublicEntries(catalogue, query, "en").some(row => row.href === page.path));
}
assert.deepEqual(numerologyOptions.map(row => row.value), ["1", "2", "3", "4", "5", "6", "7", "8", "9"]);
const html = renderToStaticMarkup(createElement(NumerologyReadingGuide));
assert.ok(/<article lang="en"/u.test(html));
for (const section of Object.values(numerologyMonthlyGuide.sections)) {
  assert.ok(html.includes(section.question) && html.includes(section.answer), "The actual component must render the complete explanation");
}
for (const link of numerologyMonthlyGuide.links) assert.ok(html.includes(`href="${link.href}"`) && html.includes(link.label));
assert.ok(numerologyMonthlyGuide.sections.scope.answer.includes("does not use your name, birth date or the calendar month"));
const extracted = [];
const receipt = captureNumerologyReadingSources(file => fs.readFileSync(file, "utf8"), (id, source) => extracted.push({ id, source }));
const expected = [numerologyMonthlyGuide.heading, numerologyMonthlyGuide.intro,
  ...Object.values(numerologyMonthlyGuide.sections).flatMap(row => [row.question, row.answer]), ...numerologyMonthlyGuide.links.map(row => row.label)];
assert.deepEqual(extracted.map(row => row.source).sort(), expected.sort());
assert.equal(receipt.nativeApproval, false);
assert.equal(receipt.releaseAuthorized, false);
assert.throws(() => captureNumerologyReadingSources(file => file === receipt.route ? "export default () => null" : fs.readFileSync(file, "utf8"), () => {}), /not rendered/);
console.log(JSON.stringify({ status: "PASS", discoveryLocales: 3, unsupportedQualifierChecks: 3, actualGuideComponentSSR: true, extractedEnglishSourceUnits: extracted.length, missingConsumerRefused: true, hydratedJourneyClaimed: false, nativeApprovalsAdded: 0 }));
