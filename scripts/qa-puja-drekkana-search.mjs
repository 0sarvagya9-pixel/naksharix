import assert from "node:assert/strict";
import fs from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { sourceLoader } from "./qa-browser-module-loader.mjs";

const load = sourceLoader({ "next/link": ({ href, children, ...props }) => React.createElement("a", { href, ...props }, children) });
globalThis.React = React;
const { pujaEducationalReferences } = load("lib/puja/educational-reference.ts");
const { pujaSourceTitles } = load("lib/search/puja-source-titles.ts");
const { pujaSourceAnswers } = load("lib/search/puja-source-answers.ts");
const { drekkanaReference } = load("lib/astrology/drekkana-reference.ts");
const { drekkanaSourceTitles } = load("lib/search/drekkana-source-titles.ts");
const { drekkanaSourceAnswers } = load("lib/search/drekkana-source-answers.ts");
const { classicalVargaCoordinates } = load("lib/astrology/varga/partition.ts");
const { getVargaDefinition } = load("lib/astrology/varga/engine.ts");
const { normalizeSearchTerm } = load("lib/search/public-search.ts");
const manifest = JSON.parse(fs.readFileSync("docs/seo-puja-drekkana-sources.json", "utf8"));
let puja = 0, drekkana = 0, rejectedQualifiers = 0, previewHolds = 0;

for (const [locale, titles] of Object.entries(pujaSourceTitles)) {
  for (const [title, slug] of titles) {
    const reference = pujaEducationalReferences.find(item => item.slug === slug);
    assert.ok(reference);
    const answers = pujaSourceAnswers(title, locale, true);
    assert.equal(answers.length, 1, `${locale}: ${title}`);
    const [answer] = answers;
    assert.equal(answer.href, `/puja-calendar#${reference.id}`);
    assert.equal(answer.answer, reference.answer);
    assert.equal(answer.heading, reference.heading);
    assert.equal(answer.locale, "en");
    assert.equal(answer.sourceTitle, title);
    assert.equal(answer.sourceLocale, locale);
    assert.equal(pujaSourceAnswers(`  ${title}  `, locale, true)[0].href, answer.href);
    for (const query of [`${title} 2040`, `book ${title}`, `${title} price`, `${title} muhurat`, `not ${title}`]) {
      assert.deepEqual(pujaSourceAnswers(query, locale, true), [], query);
      rejectedQualifiers++;
    }
    if (!["en", "hi"].includes(locale)) {
      assert.deepEqual(pujaSourceAnswers(title, locale, false), []);
      previewHolds++;
    } else assert.equal(pujaSourceAnswers(title, locale, false).length, 1);
    const binding = manifest.bindings.find(row => row.locale === locale && normalizeSearchTerm(row.sourceTitle) === normalizeSearchTerm(title));
    assert.equal(binding?.target, answer.href);
    assert.equal(binding?.topic, `puja:${slug}`);
    puja++;
  }
}
for (const [locale, titles] of Object.entries(drekkanaSourceTitles)) {
  for (const title of titles) {
    const [answer] = drekkanaSourceAnswers(title, locale, true);
    assert.equal(answer?.href, `/learn#${drekkanaReference.id}`);
    assert.equal(answer.answer, drekkanaReference.answer);
    assert.equal(answer.locale, "en");
    assert.equal(answer.sourceTitle, title);
    assert.equal(answer.sourceLocale, locale);
    for (const query of [`${title} chart`, `${title} by birth date`, `${title} 2040`]) {
      assert.deepEqual(drekkanaSourceAnswers(query, locale, true), [], query);
      rejectedQualifiers++;
    }
    if (locale !== "en") {
      assert.deepEqual(drekkanaSourceAnswers(title, locale, false), []);
      previewHolds++;
    }
    const binding = manifest.bindings.find(row => row.locale === locale && row.sourceTitle === title);
    assert.equal(binding?.target, answer.href);
    assert.equal(binding?.topic, "varga:d3");
    drekkana++;
  }
}
for (const query of ["Kali", "Rudra", "chandra graha", "Diwali", "Kali Puja Rudrabhishek", "__proto__", ""]) {
  assert.deepEqual(pujaSourceAnswers(query, "en", true), []);
}
for (const query of ["decan", "decans", "face", "Taurus decan", "D3 chart", ""]) {
  assert.deepEqual(drekkanaSourceAnswers(query, "en", true), []);
}
for (const locale of ["unknown", "__proto__", "constructor"]) {
  assert.deepEqual(pujaSourceAnswers("Kali Puja", locale, true), []);
  assert.deepEqual(drekkanaSourceAnswers("Drekkana", locale, true), []);
}

// Compare the published Leo example and half-open boundaries to the existing
// implementation; this is not an independent astrological software certification.
for (const [longitude, signIndex] of [[120, 4], [129.999999, 4], [130, 8], [139.999999, 8], [140, 0], [149.999999, 0], [150, 5]]) {
  assert.equal(classicalVargaCoordinates("D3", longitude).signIndex, signIndex, String(longitude));
}
assert.equal(getVargaDefinition("D3").publicEnabled, false);

// Render actual reference components to check shared-answer visibility and
// unique anchors. Next's Link navigation is the only declared component seam.
const { PujaEducationalReference } = load("components/seo/puja-reference.tsx");
const { DrekkanaReference } = load("components/seo/drekkana-reference.tsx");
const html = renderToStaticMarkup(React.createElement(React.Fragment, {},
  React.createElement(PujaEducationalReference), React.createElement(DrekkanaReference)));
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
assert.equal(ids.length, new Set(ids).size);
for (const reference of [...pujaEducationalReferences, drekkanaReference]) {
  assert.ok(ids.includes(reference.id));
  assert.ok(html.includes(reference.heading));
  assert.ok(html.includes(reference.answer));
}
assert.equal(puja, 18);
assert.equal(drekkana, 2);
assert.equal(manifest.counts.total, puja + drekkana);
console.log(JSON.stringify({ pass: true, puja, drekkana, previewHolds, rejectedQualifiedRequests: rejectedQualifiers,
  renderedReferences: pujaEducationalReferences.length + 1, leoBoundaryChecks: 7,
  gates: "No local-date substitution, booking activation or public Varga output",
  scope: "Source module and component render checks; compiled HTTP/browser acceptance is separate" }, null, 2));
