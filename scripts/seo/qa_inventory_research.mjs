import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import htmlParser from "next/dist/compiled/node-html-parser/index.js";
import { assertSourceOntology } from "../qa-source-ontology.mjs";

const file = process.argv[2];
if (!file) throw new Error("Usage: node scripts/seo/qa_inventory_research.mjs INVENTORY.json");
const inventory = JSON.parse(readFileSync(file, "utf8"));
assertSourceOntology(inventory);
const topics = new Map(inventory.topics.map(topic => [topic.id, topic]));
const byKind = kind => inventory.topics.filter(topic => topic.kind === kind);

assert.equal(topics.size, inventory.topics.length);
const d2 = byKind("varga-sign-placement").filter(topic => topic.attributes.chart === "D2");
assert.deepEqual([...new Set(d2.map(topic => topic.attributes.sign))].sort(), ["rashi:cancer", "rashi:leo"]);
const d30 = byKind("varga-sign-placement").filter(topic => topic.attributes.chart === "D30");
assert.deepEqual([...new Set(d30.map(topic => topic.attributes.sign))].sort(),
  ["rashi:aquarius", "rashi:aries", "rashi:capricorn", "rashi:gemini", "rashi:libra",
    "rashi:pisces", "rashi:sagittarius", "rashi:scorpio", "rashi:taurus", "rashi:virgo"]);
assert.equal(byKind("varga-sign-placement").some(topic => topic.attributes.chart === "D64"), false);
for (const topic of byKind("varga-sign-placement")) {
  assert.ok(topic.attributes.witnessLongitude > 0 && topic.attributes.witnessLongitude < 360);
  assert.ok(topics.has(topic.attributes.graha) && topics.has(topic.attributes.sign));
  assert.equal(topic.availability, topics.get(topic.parent).availability);
}

for (const [kind, field, cardinality] of [["nakshatra-comparison", "nakshatras", 27], ["moon-sign-comparison", "moonSigns", 12]]) {
  const comparisons = byKind(kind).map(topic => topic.attributes[field]);
  assert.equal(comparisons.length, cardinality * (cardinality + 1) / 2);
  assert.equal(new Set(comparisons.map(pair => pair.toSorted().join("|"))).size, comparisons.length);
  assert.ok(comparisons.flat().every(id => topics.has(id)));
  assert.equal(comparisons.filter(([first, second]) => first === second).length, cardinality);
}

const computed = new Set(inventory.topics.filter(topic => topic.attributes?.inventoryClass === "computed_scenario").map(topic => topic.id));
assert.ok([...computed].every(id => Object.keys(topics.get(id).targets).length === 0));
assert.ok(inventory.candidates.every(candidate => !computed.has(candidate.topic)));
assert.ok(byKind("bhinna-sign-distribution").every(topic => topic.availability === "held"));
assert.equal(byKind("bhinna-sign-distribution").length, 84);
assert.equal(byKind("sarva-sign-distribution").length, 12);
assert.equal(new Set(byKind("annual-guide-month").map(topic => topic.attributes.sampleDate)).size, 12);
assert.equal(byKind("annual-guide-month").length, 144);
assert.equal(byKind("annual-guide-month").some(topic => topic.attributes.sampleDate.startsWith("2028")), false);
assert.ok(inventory.candidates.some(candidate => candidate.text === "Krithika" && candidate.kind === "alternate_spelling"));
assert.ok(inventory.candidates.some(candidate => candidate.text === "आज का राशिफल"
  && topics.get(candidate.topic).targets.hi === "/hi/aaj-ka-rashifal"));
for (const candidate of inventory.candidates.filter(row => row.intent === "voice")) {
  assert.ok(candidate.text.endsWith("?"));
  const spelling = candidate.sourceSpelling ?? candidate.text;
  assert.ok(readFileSync(resolve(candidate.evidence), "utf8").includes(spelling));
  if (candidate.sourceSpelling) assert.equal(htmlParser.parse(spelling).text, candidate.text);
}
assert.ok(inventory.candidates.some(item => item.topic === "page:panchang" && item.text === "Why does today's Panchang change by city?"));
assert.ok(inventory.candidates.some(candidate => candidate.intent === "regional"
  && candidate.locale === "hi" && topics.get(candidate.topic).targets.hi === "/hi/kumbh-mela-2027"));
console.log("SEO_RESEARCH_QA=PASS");
