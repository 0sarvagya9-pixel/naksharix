import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cache = new Map();
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file);
  const compiled = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const compiledModule = { exports: {} };
  cache.set(file, compiledModule.exports);
  new Function("require", "module", "exports", compiled)(name => {
    const resolved = name.startsWith("@/") ? path.join(root, name.slice(2)) : path.resolve(path.dirname(file), name);
    assert.ok(resolved.startsWith(root + path.sep), "Only application data modules are loaded");
    return load(resolved.endsWith(".mjs") ? resolved : resolved + ".ts");
  }, compiledModule, compiledModule.exports);
  return compiledModule.exports;
}
const { readSearchQuery, searchPublicEntries } = load(path.join(root, "lib/search/public-search.ts"));
const { publicSearchCatalogue, publicSearchTools } = load(path.join(root, "lib/search/public-catalogue.ts"));
const { shopProducts } = load(path.join(root, "lib/manual-catalogue.ts"));
const entries = publicSearchCatalogue(shopProducts);
let checks = 0;
function test(name, action) { action(); checks++; console.log("PASS", name); }
const { moonPhaseAnswers } = load(path.join(root, "lib/search/moon-phase-answers.ts"));
const { moonPhaseLabels } = load(path.join(root, "lib/search/moon-phase-labels.ts"));
test("Moon phase names resolve within their own locale and publication scope", () => {
  for (const [locale, names] of Object.entries(moonPhaseLabels)) {
    for (const [phase, label] of Object.entries(names)) {
      const guide = moonPhaseAnswers(label, locale, true);
      assert.equal(guide.length, 1, locale + " / " + phase);
      assert.ok(guide[0].href.includes("festival-calendar#answer-"));
      assert.equal(guide[0].locale, locale === "hi" ? "hi" : "en");
      assert.equal(moonPhaseAnswers(label, locale, false).length, ["en", "hi"].includes(locale) ? 1 : 0);
    }
  }
  for (const locale of ["tcy", "kfa", "grt", "trp"]) assert.deepEqual(moonPhaseAnswers("full moon", locale, true), []);
  assert.deepEqual(moonPhaseAnswers("full moon hotel", "en", true), []);
  assert.deepEqual(moonPhaseAnswers("कृष्ण पक्ष अर्धचंद्र", "hi", true), []);
  assert.deepEqual(moonPhaseAnswers("lune croissante", "fr", true), []);
  assert.equal(moonPhaseAnswers("शुक्ल पक्ष का आधा चाँद", "hi", false)[0]?.heading, "शुक्ल पक्ष का आधा चाँद");
  assert.deepEqual(moonPhaseAnswers(moonPhaseLabels.fr.full, "hi", true), []);
});
test("empty/duplicate/bounded query handling", () => {
  assert.equal(readSearchQuery(undefined), "");
  assert.equal(readSearchQuery(["  kundli  ", "unrelated"]), "kundli");
  assert.equal(readSearchQuery("x".repeat(1000)).length, 160);
});
for (const locale of ["en", "hi", "hinglish"]) {
  test(locale + " kundli query finds tool and relevant report", () => {
    const result = searchPublicEntries(entries, "kundli", locale);
    assert.ok(result.some(entry => entry.href === "/kundli"));
    assert.ok(result.some(entry => entry.href === "/reports/premium-kundli"));
    assert.ok(!result.some(entry => entry.href === "/shop/5-mukhi-rudraksha"));
  });
  test(locale + " rudraksha query differs and includes real public product", () => {
    const result = searchPublicEntries(entries, "rudraksha", locale);
    assert.ok(result.some(entry => entry.href === "/shop/5-mukhi-rudraksha"));
    assert.ok(!result.some(entry => entry.href === "/kundli"));
  });
  test(locale + " unmatched and punctuation-only queries stay empty", () => {
    assert.equal(searchPublicEntries(entries, "zzzz-no-match-9274", locale).length, 0);
    assert.equal(searchPublicEntries(entries, "***", locale).length, 0);
    assert.equal(searchPublicEntries(entries, " ", locale).length, 0);
  });
  test(locale + " Hindi combining marks remain searchable", () => {
    assert.ok(searchPublicEntries(entries, "कुंडली", locale).some(entry => entry.href === "/kundli"));
    assert.ok(searchPublicEntries(entries, "रुद्राक्ष", locale).some(entry => entry.href === "/shop/5-mukhi-rudraksha"));
  });
}
test("multiple terms all match and localized exact title ranks first", () => {
  assert.equal(searchPublicEntries(entries, "FREE   KUNDLI", "en")[0].href, "/kundli");
  assert.equal(searchPublicEntries(entries, "निःशुल्क कुंडली", "hi")[0].href, "/kundli");
  assert.equal(searchPublicEntries(entries, "kundli zzzz-no-match-9274", "en").length, 0);
});
test("the authored Hinglish Panchang heading retrieves its public calendar", () => {
  const publicCopy = JSON.parse(fs.readFileSync(path.join(root, "lib/localization/public-copy.json"), "utf8"));
  const heading = publicCopy.packs.hinglish["Today's Panchang"];
  assert.equal(typeof heading, "string");
  assert.equal(searchPublicEntries(entries, heading, "hinglish")[0]?.href, "/panchang");
});
test("the published matching caption names its real calculator without changing price qualifiers", () => {
  const pageSource = fs.readFileSync(path.join(root, "app/matchmaking/page.tsx"), "utf8");
  const caption = pageSource.match(/caption="([^"]+)"/)?.[1];
  const name = caption?.match(/^(.+?) compares two birth charts\./)?.[1];
  assert.ok(name, "The existing public caption supplies the calculator name");
  assert.equal(searchPublicEntries(entries, name, "en")[0]?.href, "/matchmaking");
  assert.equal(searchPublicEntries(entries, "online " + name, "en")[0]?.href, "/matchmaking");
  assert.ok(!searchPublicEntries(entries, "free " + name, "en").some(entry => entry.href === "/matchmaking"));
});
test("inactive products are excluded and public identifiers are unique", () => {
  const unavailable = publicSearchCatalogue(shopProducts.map(product => ({ ...product, status: "inactive" })));
  assert.equal(unavailable.filter(entry => entry.category === "product").length, 0);
  assert.equal(new Set(entries.map(entry => entry.href)).size, entries.length);
  assert.ok(entries.every(entry => entry.href.startsWith("/") && !entry.href.startsWith("//")));
  assert.equal(entries.filter(entry => entry.category === "report").length, 15);
});
test("calendar year matches only while it still has listed events in the rolling window", () => {
  const during = publicSearchCatalogue([], new Date("2026-12-03T08:00:00Z"));
  const after = publicSearchCatalogue([], new Date("2031-01-01T08:00:00Z"));
  for (const query of ["festival calendar 2027", "पूजा 2026"]) {
    assert.ok(searchPublicEntries(during, query, "en").some(entry => entry.href === "/puja-calendar"));
    assert.ok(!searchPublicEntries(after, query, "en").some(entry => entry.href === "/puja-calendar"));
  }
});
const { kumbhScheduleAnswers } = load(path.join(root, "lib/search/kumbh-schedule.ts"));
const { kumbhGuideDates: schedule, seasonalPaths } = load(path.join(root, "lib/seo-seasonal.ts"));
test("each published schedule event links to its own date and language", () => {
  for (const row of schedule) for (const locale of ["en", "hi"]) {
    const place = locale === "hi" ? row.placeHi : row.placeEn;
    const heading = row[locale].split(" — ")[0];
    const query = [row.date.slice(0, 4), heading, place].join(" ");
    const [hit, ...other] = kumbhScheduleAnswers(query);
    assert.equal(other.length, 0);
    assert.equal(hit?.href, seasonalPaths.kumbh[locale] + "#kumbh-" + row.date);
    assert.equal(hit.heading, row[locale]);
    assert.ok(hit.answer.includes(place));
  }
});
test("Hindi schedule lookup accepts Devanagari years and alternate dash punctuation", () => {
  assert.equal(kumbhScheduleAnswers("नाशिक-त्र्यंबकेश्वर कुंभ मेला २०२६ ध्वजारोहण")[0]?.href, "/hi/kumbh-mela-2027#kumbh-2026-10-31");
  assert.equal(kumbhScheduleAnswers("नाशिक-त्र्यंबकेश्वर कुंभ मेला २०२७ ध्वजारोहण").length, 0);
});
test("an unrelated venue, wrong year or inconsistent bathing site cannot select an event", () => {
  for (const query of ["Prayagraj Kumbh Mela 2027 Third Amrut Snan", "नाशिक कुंभ मेला 2035 नगर प्रदक्षिणा",
    "Kushavarta Tirth Third Amrut Snan Nashik", "कुशावर्त तीर्थ तृतीय अमृत स्नान नाशिक"]) {
    assert.deepEqual(kumbhScheduleAnswers(query), []);
  }
});
test("named online calculators are discoverable without altering educational results", () => {
  for (const [query, target] of [
    ["online Guna Milan", "/matchmaking"], ["Kundli Matching online", "/matchmaking"],
    ["online Birth Chart for free", "/kundli"], ["free online Kundli Generator", "/kundli"],
  ]) {
    assert.equal(searchPublicEntries(entries, query, "en")[0]?.href, target);
  }
  assert.ok(searchPublicEntries(entries, "Guna Milan", "en").some(row => row.href === "/kundli-matching"));
});
test("calculator access qualifiers cannot turn products, paid reports or other services into named free tools", () => {
  for (const query of ["online custom birth chart consultation", "free online paid report", "free Gun Milan",
    "birth chart for free delivery", "online marriage", "unrelated brand Guna Milan online"]) {
    assert.ok(!searchPublicEntries(entries, query, "en").some(row => row.href === "/kundli" || row.href === "/matchmaking"), query);
  }
});
test("empty inventory still offers public tools/reports/articles", () => {
  const available = publicSearchCatalogue([]);
  assert.ok(searchPublicEntries(available, "kundli", "en").length > 0);
  assert.ok(available.some(entry => entry.category === "article"));
  assert.equal(publicSearchTools.slice(0, 6).length, 6);
});
test("legacy incomplete public snapshot cannot break all search", () => {
  const available = publicSearchCatalogue([null, { ...shopProducts[0], tags: undefined }, { ...shopProducts[1], name: null }]);
  assert.equal(available.filter(entry => entry.category === "product").length, 1);
  assert.ok(searchPublicEntries(available, "rudraksha", "en").some(entry => entry.href === "/shop/5-mukhi-rudraksha"));
});
const { nakshatraDirectory } = load(path.join(root, "lib/nakshatra/directory.ts"));
const { nakshatraFromLongitude } = load(path.join(root, "lib/astrology/own-engine/nakshatra.ts"));
test("all 27 directory names and their existing regional aliases resolve to the correct page", () => {
  assert.equal(nakshatraDirectory.length, 27);
  for (const guide of nakshatraDirectory) {
    for (const name of [guide.hindi, guide.name, ...guide.aliases]) {
      assert.ok(searchPublicEntries(entries, name, "hi").some(entry => entry.href === "/nakshatra/" + guide.slug), name);
    }
    for (const row of guide.padas) {
      const start = row.startMinutes / 60, end = row.endMinutes / 60;
      assert.deepEqual(nakshatraFromLongitude(start), { name: guide.name, pada: row.number });
      assert.deepEqual(nakshatraFromLongitude(end - 1e-8), { name: guide.name, pada: row.number });
    }
  }
});
test("zodiac searches reach the same sign in the three existing UI languages", () => {
  for (const query of ["मेष राशिफल","Mesh rashifal","Aries horoscope"])
    assert.equal(searchPublicEntries(entries, query, "en")[0].href, "/horoscope/aries");
});
const { zodiacSearchPath } = load(path.join(root, "lib/search/zodiac-lookup.ts"));
const { zodiacLabels } = load(path.join(root, "lib/search/zodiac-labels.ts"));
test("every retained multilingual sign lookup reaches its real sign in the catalogue", () => {
  for (const [locale, terms] of Object.entries(zodiacLabels)) {
    for (const [term, slug] of Object.entries(terms)) {
      const destination = "/horoscope/" + slug;
      assert.equal(zodiacSearchPath(term, locale, true), destination);
      assert.equal(searchPublicEntries(entries, term, "en", new Set([destination]))[0]?.href, destination);
      if (locale !== "en" && locale !== "hi") assert.equal(zodiacSearchPath(term, locale, false), undefined);
    }
  }
  assert.equal(zodiacSearchPath("unlisted sign", "en", true), undefined);
});
test("sign-qualified CLDR keywords preserve language selection and the preview gate", () => {
  for (const [locale, label, slug] of [
    ["az", "tərəzi bürcü", "libra"], ["bn", "মিথুনরাশি", "gemini"],
    ["gu", "સિંહ રાશિ", "leo"], ["ne", "वृश्चिक राशि", "scorpio"]
  ]) {
    assert.equal(zodiacSearchPath(label, locale, true), "/horoscope/" + slug);
    assert.equal(zodiacSearchPath(label, locale, false), undefined);
  }
  assert.equal(zodiacSearchPath("bürcü", "az", true), undefined);
  assert.equal(zodiacSearchPath("তুলারাশি", "en", true), undefined);
});
const { observanceTitles } = load(path.join(root, "lib/search/observance-titles.ts"));
const { festivalAnswers } = load(path.join(root, "lib/search/festival-answers.ts"));
const { nextTwoYearsPujaCalendar } = load(path.join(root, "lib/puja/observances.ts"));
test("sourced festival titles reach a dated entry in the visible calendar and expire with it", () => {
  const now = new Date("2026-12-04T06:00:00Z");
  const {events} = nextTwoYearsPujaCalendar(now);
  for (const [locale, aliases] of Object.entries(observanceTitles)) {
    for (const [title, name] of aliases) {
      const event = events.find(row => row.name === name);
      assert.ok(event, name);
      const [answer] = festivalAnswers(title, locale, true, now);
      assert.equal(answer.href, (locale === "hi" ? "/hi" : "") + "/festival-calendar#observance-" + event.id);
      assert.equal(answer.locale, locale === "hi" ? "hi" : "en");
      assert.deepEqual(festivalAnswers(title, locale, true, new Date("2040-01-01T12:00:00Z")), []);
      if (locale !== "hi" && locale !== "en") assert.deepEqual(festivalAnswers(title, locale, false, now), []);
    }
  }
  assert.deepEqual(festivalAnswers("unlisted community festival", "en", true, now), []);
});
const { searchAnswerPassages } = load(path.join(root, "lib/search/answer-passages.ts"));
const { chartTermExamples } = load(path.join(root, "lib/blog-content.ts"));
const { answerAnchor } = load(path.join(root, "lib/search/answer-anchor.ts"));
test("qualified chart definitions lead to the same worked example shown in the guide", () => {
  for (const example of chartTermExamples) {
    for (const term of example.terms) {
      const [first] = searchAnswerPassages("Explain the " + term);
      assert.equal(first?.href, "/blog/" + example.slug + "#" + answerAnchor(example.heading));
      assert.equal(first.answer, example.answer);
    }
    assert.ok(fs.existsSync(path.join(root, "app", example.link.href, "page.tsx")));
  }
  const [dateOnly] = searchAnswerPassages("Ascendant by birth date alone");
  assert.ok(dateOnly.answer.includes("local birth time and birthplace"));
  for (const unrelated of ["weather by birth date", "vimshottari by birth date", "explain the weather", "moon sign calculator", "vimshottari dasha for sale"]) {
    assert.equal(searchAnswerPassages(unrelated).length, 0);
  }
});
test("daily and weekly sign searches reach the requested zodiac sign", () => {
  for (const { slug, name } of load(path.join(root, "lib/zodiac.ts")).zodiacSigns) {
    for (const query of [`daily horoscope for ${name}`, `${name} this week`]) {
      assert.equal(searchPublicEntries(entries, query, "en")[0]?.href, "/horoscope/" + slug);
    }
  }
});
console.log("PUBLIC_SEARCH_CONTRACT=" + JSON.stringify({ checks, indexedPublicEntries: entries.length, externalRequests: 0 }));
