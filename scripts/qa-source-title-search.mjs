import assert from "node:assert/strict";
import fs from "node:fs";
import { sourceLoader } from "./qa-browser-module-loader.mjs";

const load = sourceLoader({});
const { tarotSourceTitles } = load("lib/search/tarot-source-titles.ts");
const { tarotSourceAnswers } = load("lib/search/tarot-source-answers.ts");
const { tarotReferenceCards, tarotLang } = load("lib/astrology/tarot-reading.ts");
const { additionalObservanceTitles } = load("lib/search/additional-observance-titles.ts");
const { festivalSourceAnswers } = load("lib/search/festival-source-answers.ts");
const { zodiacSourceTitles } = load("lib/search/zodiac-source-titles.ts");
const { zodiacSearchPath } = load("lib/search/zodiac-lookup.ts");
const { tithiSourceTitles } = load("lib/search/tithi-source-titles.ts");
const { tithiSourceAnswers } = load("lib/search/tithi-source-answers.ts");
const { tithis } = load("lib/astrology/own-engine/panchang-lunar.ts");
const { lunarNodeSourceTitles } = load("lib/search/lunar-node-source-titles.ts");
const { lunarNodeSourceAnswers } = load("lib/search/lunar-node-source-answers.ts");
const { lunarNodeReferences } = load("lib/astrology/lunar-nodes-reference.ts");
const { nakshatraSourceTitles } = load("lib/search/nakshatra-source-titles.ts");
const { nakshatraSourceAnswers } = load("lib/search/nakshatra-source-answers.ts");
const { nakshatraDirectory } = load("lib/nakshatra/directory.ts");
const { adjudicatedFestivalTitles, adjudicatedFestivalAnswers } = load("lib/search/adjudicated-festival-answers.ts");
const { pujaEducationalReferences } = load("lib/puja/educational-reference.ts");
const { normalizeSearchTerm } = load("lib/search/public-search.ts");
const { sourceReferenceAnswers } = load("lib/search/source-reference-answers.ts");
const { nextTwoYearsPujaCalendar } = load("lib/puja/observances.ts");
const manifest = JSON.parse(fs.readFileSync("docs/seo-reference-title-sources.json", "utf8"));
const adjudicated = JSON.parse(fs.readFileSync("docs/seo-adjudicated-festival-sources.json", "utf8"));
const now = new Date("2026-12-04T12:00:00Z");
let tarot = 0, festival = 0, zodiac = 0, tithi = 0, lunarNode = 0, nakshatra = 0;

for (const [locale, rows] of Object.entries(tarotSourceTitles)) {
  for (const [title, slug] of rows) {
    const display = locale === "es" || locale === "hi" || locale === "hinglish" ? locale : "en";
    const card = tarotReferenceCards(display).find(item => item.id === `tarot-card-${slug}`);
    assert.ok(card, title);
    for (const orientation of ["", "upright", "reversed"]) {
      const query = `tarot ${title} ${orientation}`;
      const [answer] = tarotSourceAnswers(query, locale, true);
      assert.equal(answer?.href, `/tarot#${card.id}`, query);
      assert.equal(answer.locale, tarotLang(display));
      assert.equal(answer.heading, card.name);
      assert.equal(answer.sourceTitle, title);
      assert.equal(answer.sourceLocale, locale);
      assert.ok(answer.answer.includes(orientation === "reversed" ? card.reversed : card.upright));
      assert.deepEqual(tarotSourceAnswers(query, locale, false), []);
    }
    assert.deepEqual(tarotSourceAnswers(title, locale, true), []);
    assert.deepEqual(tarotSourceAnswers(`not tarot ${title}`, locale, true), []);
    assert.deepEqual(tarotSourceAnswers(`tarot ${title} stock price`, locale, true), []);
    assert.deepEqual(tarotSourceAnswers(`tarot ${title}`, "unregistered", true), []);
    tarot++;
  }
}
// Selecting a draft language preserves an existing Hindi/Hinglish reader
// preference. The source title's language must not force the Tarot answer
// back to English when the clicked guide still displays that reader's deck.
const frenchLovers = tarotSourceTitles.fr.find(([, slug]) => slug === "the-lovers")[0];
for (const reader of ["hi", "hinglish"]) {
  const card = tarotReferenceCards(reader).find(item => item.id === "tarot-card-the-lovers");
  for (const orientation of ["upright", "reversed"]) {
    const [answer] = tarotSourceAnswers(`tarot ${frenchLovers} ${orientation}`, "fr", true, reader, "fr");
    assert.equal(answer.href, `/tarot#${card.id}`);
    assert.equal(answer.locale, tarotLang(reader));
    assert.equal(answer.heading, card.name);
    assert.equal(answer.answer, card[orientation]);
    assert.equal(answer.sourceTitle, frenchLovers);
    assert.equal(answer.sourceLocale, "fr");
  }
}
const dates = new Map(nextTwoYearsPujaCalendar(now).events.map(event => [event.id, event]));
for (const [locale, rows] of Object.entries(additionalObservanceTitles)) {
  for (const [title, event] of rows) {
    const [answer] = festivalSourceAnswers(title, locale, true, now);
    const actual = dates.get(answer?.href.split("#observance-")[1]);
    assert.equal(actual?.name, event, `${locale} ${title}`);
    assert.equal(answer.sourceTitle, title);
    assert.equal(answer.sourceLocale, locale);
    assert.deepEqual(festivalSourceAnswers(`${title} 2040`, locale, true, now), []);
    assert.deepEqual(festivalSourceAnswers(title, locale, true, new Date("2040-01-01T12:00:00Z")), []);
    if (!['en', 'hi'].includes(locale)) assert.deepEqual(festivalSourceAnswers(title, locale, false, now), []);
    festival++;
  }
}
assert.match(festivalSourceAnswers("Rama Navami", "en", true, new Date("2027-04-16T12:00:00Z"))[0].href,
  /2028-04-03-ram-navami-puja-smarta$/);
for (const [locale, rows] of Object.entries(zodiacSourceTitles)) {
  for (const [title, slug] of rows) {
    assert.equal(zodiacSearchPath(title, locale, true), `/horoscope/${slug}`);
    assert.equal(zodiacSearchPath(`${title} stock price`, locale, true), undefined);
    if (!['en', 'hi'].includes(locale)) assert.equal(zodiacSearchPath(title, locale, false), undefined);
    zodiac++;
  }
}
const tithiNames = new Set(tithis.map(name => name.toLowerCase()));
for (const [locale, rows] of Object.entries(tithiSourceTitles)) {
  for (const [title, slug] of rows) {
    assert.ok(tithiNames.has(slug), `${locale} ${title} ${slug}`);
    const [answer] = tithiSourceAnswers(title, locale, true);
    assert.equal(answer?.href, `/panchang#panchang-tithi-${slug}`);
    assert.equal(answer.sourceTitle, title);
    assert.equal(answer.sourceLocale, locale);
    assert.equal(answer.locale, "en");
    assert.deepEqual(tithiSourceAnswers(`${title} 2040`, locale, true), []);
    if (!['en', 'hi'].includes(locale)) assert.deepEqual(tithiSourceAnswers(title, locale, false), []);
    tithi++;
  }
}
for (const [locale, rows] of Object.entries(lunarNodeSourceTitles)) {
  for (const [title, node] of rows) {
    const reference = lunarNodeReferences[node];
    assert.ok(reference, `${locale} ${title}`);
    const [answer] = lunarNodeSourceAnswers(title, locale, true);
    assert.equal(answer?.href, `/transits#${reference.id}`);
    assert.equal(answer.heading, reference.heading);
    assert.equal(answer.answer, reference.answer);
    assert.equal(answer.sourceTitle, title);
    assert.equal(answer.sourceLocale, locale);
    assert.equal(answer.locale, "en");
    for (const qualifier of ["2040", "remedy", "kaal"]) {
      assert.deepEqual(lunarNodeSourceAnswers(`${title} ${qualifier}`, locale, true), []);
    }
    if (!['en', 'hi'].includes(locale)) assert.deepEqual(lunarNodeSourceAnswers(title, locale, false), []);
    lunarNode++;
  }
}
for (const [locale, rows] of Object.entries(nakshatraSourceTitles)) {
  for (const [title, slug] of rows) {
    const guide = nakshatraDirectory.find(row => row.slug === slug);
    assert.ok(guide, `${locale} ${title}`);
    const [answer] = nakshatraSourceAnswers(title, locale, true);
    assert.equal(answer?.href, `/nakshatra/${slug}`);
    assert.equal(answer.heading, `${guide.name} Nakshatra`);
    assert.equal(answer.sourceTitle, title);
    assert.equal(answer.sourceLocale, locale);
    assert.equal(answer.locale, "en");
    assert.ok(answer.answer.includes(`${guide.padas[0].start} in ${guide.padas[0].sign}`));
    assert.ok(answer.answer.includes(`${guide.padas[3].end} in ${guide.padas[3].sign}`));
    assert.ok(answer.answer.includes(`lord is ${guide.lord}`));
    assert.deepEqual(nakshatraSourceAnswers(`${title} compatibility`, locale, true), []);
    if (!['en', 'hi'].includes(locale)) assert.deepEqual(nakshatraSourceAnswers(title, locale, false), []);
    nakshatra++;
  }
}
for (const row of manifest.holds) {
  const registry = {'tarot-card':tarotSourceTitles, festival:additionalObservanceTitles, rashi:zodiacSourceTitles,
    tithi:tithiSourceTitles, graha:lunarNodeSourceTitles, nakshatra:nakshatraSourceTitles}[row.family];
  assert.ok(!(registry[row.locale] ?? []).some(([label]) => normalizeSearchTerm(label) === row.normalized), row.label);
}
const sourceKeys = new Map();
for (const row of manifest.rows) {
  assert.equal(normalizeSearchTerm(row.label), normalizeSearchTerm(row.articleTitle));
  assert.equal(normalizeSearchTerm(row.label), row.lookupNormalized);
  assert.equal(row.license, "CC0-1.0");
  assert.ok(row.revision > 0 && /^Q\d+$/.test(row.entity));
  const key = `${row.locale}:${row.lookupNormalized}`;
  assert.ok(!sourceKeys.has(key) || sourceKeys.get(key) === row.topic, `Cross-family collision: ${key}`);
  sourceKeys.set(key, row.topic);
  assert.equal(manifest.sources.find(source => source.entity === row.entity && source.revision === row.revision)?.sha256,
    row.entitySha256);
}
assert.equal(sourceKeys.size, manifest.rows.length);
for (const row of adjudicated.rows) {
  assert.ok(adjudicatedFestivalTitles[row.locale].some(([label, target]) => label === row.label && target === row.target));
  const [answer] = adjudicatedFestivalAnswers(row.label, row.locale, true);
  const reference = pujaEducationalReferences.find(item => item.slug === row.target);
  assert.ok(reference, row.label);
  assert.equal(answer?.href, row.href);
  assert.equal(answer.answer, reference.answer);
  assert.equal(answer.heading, reference.heading);
  assert.equal(answer.sourceTitle, row.label);
  assert.equal(answer.sourceLocale, row.locale);
  assert.equal(answer.locale, "en");
  assert.ok(!sourceKeys.has(`${row.locale}:${normalizeSearchTerm(row.label)}`));
  assert.notEqual(row.selectedSource.topic, row.conflictingSourcesPreserved[0].topic);
  assert.deepEqual(adjudicatedFestivalAnswers(row.label, row.locale, false), []);
  assert.deepEqual(adjudicatedFestivalAnswers(`${row.label} 2040`, row.locale, true), []);
  assert.deepEqual(adjudicatedFestivalAnswers(`${row.label} booking`, row.locale, true), []);
}
assert.deepEqual(adjudicatedFestivalAnswers("ജന്മാഷ്ടമി", "sa", true), []);
assert.deepEqual(adjudicatedFestivalAnswers("होली", "constructor", true), []);
assert.deepEqual(festivalSourceAnswers("灌仏会", "ja", true, now), []);
assert.equal(zodiacSearchPath("ليندۍ", "ps", true), undefined);
assert.deepEqual(festivalSourceAnswers("Holi", "constructor", true, now), []);
assert.deepEqual(tarotSourceAnswers("tarot The Fool", "constructor", true), []);
assert.deepEqual(tithiSourceAnswers("Amavasya", "constructor", true), []);
assert.deepEqual(lunarNodeSourceAnswers("Rahu", "constructor", true), []);
assert.deepEqual(nakshatraSourceAnswers("स्वाती नक्षत्र", "constructor", true), []);
assert.equal(tithiSourceAnswers("துவாதசி", "ta", true).some(row => row.href.endsWith("trayodashi")), false);
for (const preview of [false, true]) {
  for (const [read, query, href] of [[tithiSourceAnswers, "Dvadashi", "/panchang#panchang-tithi-dwadashi"],
    [lunarNodeSourceAnswers, "Rahu", "/transits#lunar-node-rahu"]]) {
    const [answer] = sourceReferenceAnswers(read, query, "hinglish", preview);
    assert.equal(answer?.href, href);
    assert.equal(answer.locale, "en");
    assert.equal(answer.sourceLocale, "en");
    assert.deepEqual(sourceReferenceAnswers(read, query + " 2040", "hinglish", preview), []);
    assert.deepEqual(sourceReferenceAnswers(read, query, "constructor", preview), []);
  }
}
const explicitHinglish = [{ locale: "hi-Latn", heading: "An existing exact Hinglish answer" }];
assert.equal(sourceReferenceAnswers(() => explicitHinglish, "example", "hinglish", true), explicitHinglish);
console.log(JSON.stringify({tarotPairs:tarot, tarotOrientationQueries:tarot*3, festivalPairs:festival,
  zodiacPairs:zodiac, tithiSourcePairs:tithi, lunarNodePairs:lunarNode, nakshatraPairs:nakshatra, semanticHolds:manifest.holds.length,
  sourceQualifiedPairs:manifest.rows.length, independentlyAdjudicatedAliases:adjudicated.rows.length,
  sourceScope:"Public source identities, native publication acceptance not asserted"}));
