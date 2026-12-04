import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cache = new Map();
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file);
  assert.ok(file.startsWith(root + path.sep), "Only local application modules may load");
  const output = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const compiledModule = { exports: {} };
  cache.set(file, compiledModule.exports);
  new Function("require", "module", "exports", output)(name => {
    const target = name.startsWith("@/") ? path.join(root, name.slice(2)) : path.resolve(path.dirname(file), name);
    return load(target.endsWith(".mjs") ? target : target + ".ts");
  }, compiledModule, compiledModule.exports);
  return compiledModule.exports;
}

const { searchAnswerPassages } = load(path.join(root, "lib/search/answer-passages.ts"));
const { blogPosts } = load(path.join(root, "lib/blog-content.ts"));
const { seasonalCopy } = load(path.join(root, "lib/seo-seasonal-copy.ts"));
const { answerAnchor } = load(path.join(root, "lib/search/answer-anchor.ts"));
const articleSource = fs.readFileSync(path.join(root, "app/blog/[slug]/page.tsx"), "utf8");
const seasonalSource = fs.readFileSync(path.join(root, "components/seo/seasonal-guides.tsx"), "utf8");
assert.ok(articleSource.includes("post.sections.map") && articleSource.includes("id={answerAnchor(part.heading)}"));
assert.ok(seasonalSource.includes("data.sections.map") && seasonalSource.includes("answerAnchor("));

const cases = [
  ["Buyer checklist", "/blog/rudraksha-product-buying-checklist"],
  ["Ceremony coordination", "/blog/how-to-book-puja-online"],
  ["Decision making", "/blog/tarot-reflection"],
  ["PDF Kundli", "/blog/personalized-astrology-report-delivery-guide"],
  ["Puja booking", "/blog/how-to-book-puja-online"],
  ["Kaal Sarp Dosha", "/blog/kaal-sarp-dosha-rule"],
  ["Last day of the main Mela period", "/kumbh-mela-2027"],
];
for (const [query, destination] of cases) {
  const found = searchAnswerPassages(query);
  assert.equal(found.length, 1, query + " should have one specific educational answer");
  const [result] = found;
  assert.equal(result.path, destination);
  assert.equal(result.href, destination + "#" + answerAnchor(query));
  assert.equal(result.locale, "en");
  const section = destination.startsWith("/blog/")
    ? blogPosts.find(post => "/blog/" + post.slug === destination)?.sections.find(part => part.heading === query)
    : null;
  const body = section?.paragraphs[0] ?? seasonalCopy.kumbh.en.sections.find(([heading]) => heading === query)?.[1];
  assert.equal(result.answer, body, "Search answer must be the actual rendered destination text");
  assert.ok(result.answer.length > 160, "An answer needs useful explanation, not a keyword label");
  assert.equal(searchAnswerPassages(query + " unrelated-937").length, 0, "Unrelated query qualifiers must not match");
}

const { indexableKundliGuideLanguages } = load(path.join(root, "lib/kundli-guide-routes.ts"));
assert.deepEqual(indexableKundliGuideLanguages, ["en", "hi"], "Unreviewed guide languages must stay held");
const mela = searchAnswerPassages("Last day of the main Mela period")[0];
assert.ok(mela.answer.includes("30 September 2027") && mela.answer.includes("24 July 2028"), "Distinguish the two endings");
assert.equal(searchAnswerPassages("Third Amrut Snan Ramtirth")[0]?.href, "/kumbh-mela-2027#kumbh-2027-09-11");
assert.equal(searchAnswerPassages("Third Amrut Snan Kushavarta Tirth")[0]?.href, "/kumbh-mela-2027#kumbh-2027-09-12");

// Verify the article's worked examples against the real geometric rule.
// These are explanatory fixtures, not assertions about anyone's birth chart.
const { evaluateNodalContainment, CLASSICAL_PATTERN_GRAHAS } = load(path.join(root, "lib/astrology/strength/traditional-patterns.ts"));
const signs = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
const position = (planet, longitude) => ({ planet, absoluteLongitude: longitude, degree: longitude % 30, sign: signs[Math.floor(longitude / 30)] });
const chart = longitudes => [...CLASSICAL_PATTERN_GRAHAS.map((planet, i) => position(planet, longitudes[i])), position("Rahu", 30), position("Ketu", 210)];
assert.equal(evaluateNodalContainment(chart([40, 60, 80, 100, 120, 150, 190]))?.contained, true);
assert.equal(evaluateNodalContainment(chart([250, 60, 80, 100, 120, 150, 190]))?.contained, false);
const boundary = evaluateNodalContainment(chart([30, 60, 80, 100, 120, 150, 190]));
assert.equal(boundary?.contained, true);
assert.equal(boundary?.boundary, true);
assert.equal(boundary?.verified, false, "The educational explanation does not confer independent verification");
assert.equal(evaluateNodalContainment(chart([40, 60, 80, 100, 120, 150, 190]).slice(1)), null);

const guide = blogPosts.find(post => post.slug === "kaal-sarp-dosha-rule");
assert.ok(guide.related.some(link => link.href === "https://science.nasa.gov/svs/moon-essentials-orbit/"));
assert.ok(guide.related.some(link => link.href === "https://www.astrosage.com/free/kaalsarp-yog.asp"));
assert.ok(guide.sections.some(part => part.heading === "What a result does not tell you"));
console.log("OWNED_EDUCATION_SEARCH=PASS;SPECIFIC_VISIBLE_ANSWERS=7;NODAL_EXAMPLES=4;LANGUAGE_HOLDS=PRESERVED;HTTP_READBACK=SEPARATE");

await import("./qa-matching-guide-answers.mjs");
