import assert from "node:assert/strict";
import { sourceLoader } from "./qa-browser-module-loader.mjs";

const load = sourceLoader();
const { matchingGuideAnswers } = load("lib/search/matching-guide-answers.ts");
const { matchingGuideQuestions, growthPages } = load("lib/growth-pages.ts");
const { searchAnswerPassages, indexedPassages } = load("lib/search/answer-passages.ts");
const { answerAnchor } = load("lib/search/answer-anchor.ts");
const cases = [
  ["compare both birth charts", "birthCharts"],
  ["compare two birth charts online", "birthCharts"],
  ["bride and groom chart matching", "birthCharts"],
  ["couple kundli matching", "birthCharts"],
  ["panchang versus guna milan", "panchang"],
  ["ashtakoot and panchang", "panchang"],
  ["panchang kundli matching guide", "panchang"],
  ["ascendant and ashtakoota", "lagna"],
  ["kundali matching versus lagna", "lagna"],
  ["lagna ashtakoot guide", "lagna"],
  ["janma patrika matching", "patrika"],
  ["guna milan using janam patrika", "patrika"],
  ["patrika kundali matching guide", "patrika"],
];
let positive = 0;
for (const [query, key] of cases) {
  const faq = matchingGuideQuestions[key];
  const href = "/kundli-matching#" + answerAnchor(faq.question);
  for (const form of [query, "  " + query.toUpperCase() + "?  "]) {
    const rows = matchingGuideAnswers(form);
    assert.equal(rows.length, 1, form);
    assert.deepEqual(rows.map(row => [row.href, row.locale, row.heading, row.answer]), [[href, "en", faq.question, faq.answer]]);
    assert.ok(searchAnswerPassages(form).some(row => row.href === href && row.answer === faq.answer));
    positive++;
  }
  const rendered = growthPages["kundli-matching"].faqs.find(row => row.question === faq.question);
  assert.deepEqual(rendered, faq, "The resolver must use the actual visible FAQ source");
  assert.equal(indexedPassages.filter(row => row.path === "/kundli-matching" && row.heading === faq.question).length, 1);
}

const negatives = [
  "gun", "gun match", "match a gun online", "online target matching", "patrika", "lagna", "panchang",
  "daily horoscope", "couple horoscope matching tomorrow", "compare two birth charts with names only",
  "compare two birth charts without birth time", "my panchang guna milan", "panchang guna milan score 28",
  "panchang guna milan wedding date", "panchang guna milan muhurat", "panchang guna milan today",
  "panchang guna milan 2027", "panchang guna milan birth time 12 30", "panchang guna milan remedies",
  "panchang guna milan forecast", "panchang guna milan certainty", "panchang guna milan login",
  "lagna guna milan name score", "lagna guna milan marriage prediction", "lagna guna milan muhurat",
  "lagna guna milan panchang", "guna milan using patrika newspaper", "janma patrika matching upload",
  "couple horoscope matching counselling", "couple horoscope matching result", "couple horoscope matching 36",
  "guna milan", "kundli matching", "ashtakoota", "compare two birth charts delete account",
  "compare two birth charts" + " ".repeat(150) + "today",
];
for (const query of negatives) assert.deepEqual(matchingGuideAnswers(query), [], query);
for (const [query] of cases) {
  assert.deepEqual(matchingGuideAnswers("my " + query), [], "No personal result is calculated");
  assert.deepEqual(matchingGuideAnswers(query + " today"), [], "No time scope is inferred");
  assert.deepEqual(matchingGuideAnswers(query + " unsupported"), [], "All qualifiers must be consumed");
}
assert.equal(Object.keys(matchingGuideQuestions).length, 4);
console.log(JSON.stringify({ status: "PASS", scope: "Matching educational resolver and actual FAQ binding", positive, negative: negatives.length + cases.length * 3, visibleEnglishAnswers: 4, nativeApprovals: 0 }));
