import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { captureSeoGrowthSources } from "./localization-seo-source.mjs";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const read = file => fs.readFileSync(file, "utf8");
const source = read("lib/growth-pages.ts");
const loaded = { exports: {} };
new Function("module", "exports", "require", ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(loaded, loaded.exports, name => { throw Error("Unexpected growth source import: " + name); });
const { growthPages, matchingGuideQuestions } = loaded.exports;
function collect(override) {
  const units = [];
  const result = captureSeoGrowthSources(file => override?.[file] ?? read(file), (id, source, sourceRef) => units.push({ id, source, sourceRef }));
  return { units, result };
}
const { units, result } = collect();
assert.equal(new Set(units.map(row => row.id)).size, units.length);
assert.equal(result.nativeApproval, false);
assert.equal(result.releaseAuthorized, false);
assert.equal(result.sourceLanguage, "en");
let expectedCount = 0;
for (const consumer of result.consumers) {
  const page = growthPages[consumer.page];
  const expected = [];
  if (consumer.fields === "guide-and-metadata") {
    expected.push(...[page.title, page.description, page.h1, page.h2, page.intro]);
    expected.push(...page.ctas.filter(cta => !/^\/hi(?:\/|$)/u.test(cta.href)).map(cta => cta.label));
    expected.push(...page.highlights ?? []);
    expected.push(...(page.sections ?? []).flatMap(section => [section.heading, section.body]));
  }
  expected.push(...page.faqs.filter(faq => !Object.values(matchingGuideQuestions).some(existing => existing === faq)).flatMap(faq => [faq.question, faq.answer]));
  const actual = units.filter(unit => unit.id.startsWith("seo.growth." + consumer.page + ".")).map(unit => unit.source);
  assert.deepEqual(actual.sort(), expected.sort(), "Every actually consumed source field must be collected: " + consumer.page);
  expectedCount += expected.length;
}
assert.equal(units.length, expectedCount);
assert.ok(units.some(unit => unit.source === "Which birth details matter?"));
assert.ok(units.some(unit => unit.source === growthPages["free-kundli"].sections[2].body));
assert.ok(!units.some(unit => unit.source === matchingGuideQuestions.birthCharts.answer), "Existing named matching units must not be duplicated");
assert.ok(!units.some(unit => unit.source === growthPages["monthly-horoscope"].intro), "Unrendered table bodies are not source coverage");
assert.ok(!units.some(unit => /\p{Script=Devanagari}/u.test(unit.source)), "The existing Hindi CTA is not an English source");
// Moving source lines cannot invalidate selected translations with unchanged text.
assert.deepEqual(collect({ "lib/growth-pages.ts": "\n// Non-content source movement\n" + source }).units, units);
const before = source.indexOf('"free-kundli": {'), after = source.indexOf('"kundli-matching": {');
assert.ok(before >= 0 && after > before);
const first = source.slice(before, after), changed = source.slice(0, before) + first.replace("Which birth details matter?", "Which recorded birth details matter?") + source.slice(after);
const changedUnits = collect({ "lib/growth-pages.ts": changed }).units;
const priorById = new Map(units.map(unit => [unit.id, unit]));
assert.equal(changedUnits.filter(unit => !priorById.has(unit.id)).length, 2, "Only the changed section identity and its bound body need review");
for (const unit of changedUnits) if (priorById.has(unit.id)) assert.deepEqual(unit, priorById.get(unit.id));
assert.throws(() => collect({ "lib/growth-pages.ts": source.replace("...Object.values(matchingGuideQuestions)", "...Object.values(unreviewedQuestions)") }), /Unrecognized SEO FAQ spread/);
assert.throws(() => collect({ "lib/growth-pages.ts": source.replace('question: "Is the free Kundli enough to start?"', 'question: getDynamicQuestion()') }), /Nonliteral SEO source text/);
assert.throws(() => collect({ "app/free-kundli/page.tsx": read("app/free-kundli/page.tsx").replace("<SeoGrowthPage page={page}", "<OtherPage page={page}") }), /SEO source consumer changed/);
assert.throws(() => collect({ "lib/growth-pages.ts": source.replace('path: "/free-kundli"', 'path: "/unrelated"') }), /SEO route identity changed/);
console.log(JSON.stringify({ status: "PASS", sourceRecords: units.length, actualConsumers: result.consumers.length, preservedMatchingSupplement: true, noRuntimeActivation: true, negativeChecks: 4, sourceMovementAndScopedChangeChecks: 2 }));
