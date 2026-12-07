import assert from "node:assert/strict";
import fs from "node:fs";
import { sourceLoader } from "./qa-browser-module-loader.mjs";

const load = sourceLoader({});
const { contextSourceAnswers } = load("lib/search/context-source-answers.ts");
const { contextSourceAliases } = load("lib/search/context-source-aliases.ts");
const { normalizeSearchTerm, readSearchQuery } = load("lib/search/public-search.ts");
const { tarotReferenceCards, tarotLang } = load("lib/astrology/tarot-reading.ts");
const { zodiacSigns, zodiacIntroduction } = load("lib/zodiac.ts");
const manifest = JSON.parse(fs.readFileSync("docs/seo-context-alias-sources.json", "utf8"));
const now = new Date("2026-12-04T12:00:00Z");
const keys = new Set();
let queries = 0, rejectedQueries = 0, readerLanguageChecks = 0;

assert.equal(manifest.rows.length, manifest.counts.contextualAliases);
assert.equal(manifest.holds.length, manifest.counts.heldAssociations);
assert.equal(manifest.holds.filter(row => row.semanticDecision === "HOLD").length, manifest.counts.heldSemanticAssociations);
assert.equal(manifest.rows.length + manifest.holds.length, manifest.counts.reviewedSourceAssociations);
assert.equal(Object.values(contextSourceAliases).flat().length, manifest.rows.length);
for (const snapshot of Object.values(manifest.snapshots)) {
  assert.equal(snapshot.httpStatus, 200);
  assert.match(snapshot.sha256, /^[a-f0-9]{64}$/u);
  const url = new URL(snapshot.requestUrl);
  assert.match(url.hostname, /^[a-z-]+\.wikipedia\.org$/u);
  assert.equal(url.pathname, "/w/api.php");
  assert.equal(url.searchParams.get("action"), "query");
  assert.ok(Date.parse(snapshot.completedAt) >= Date.parse(snapshot.requestStartedAt));
}
for (const row of [...manifest.rows, ...manifest.holds]) {
  assert.equal(row.lookupNormalized, normalizeSearchTerm(row.label));
  assert.equal(row.runtimeGate, "preview_only");
  assert.equal(row.bareKeyUseClaimed, false);
  assert.equal(row.nativeAcceptanceClaimed, false);
  assert.ok(row.semanticReason?.length > 15);
  assert.match(row.entitySha256, /^[a-f0-9]{64}$/u);
  assert.equal(row.entityLicense, "CC0-1.0");
  assert.equal(row.license, "CC-BY-SA-4.0");
  assert.equal(new URL(row.entitySource).searchParams.get("revision"), String(row.entityRevision));
  assert.equal(new URL(row.articleRevisionUrl).searchParams.get("oldid"), String(row.articleRevision));
  assert.equal(new URL(row.articleRevisionUrl).searchParams.get("title"), row.articleTitle);
  assert.ok(Number.isSafeInteger(row.articleRevision) && row.articleRevision > 0);
  assert.ok(row.metadataSha256.length > 0 && row.metadataSha256.every(sha => manifest.snapshots[sha]));
  assert.ok(["exact_authored_non_fragment_redirect_listed_by_primary_target", "exact_prefix_of_parenthetical_primary_title", "redirect_fragment_scope_unverified"].includes(row.sourceIdentityMode));
  if (row.sourceIdentityMode === "exact_prefix_of_parenthetical_primary_title") assert.ok(row.retainedQualifier);
}
for (const row of manifest.rows) {
  const key = `${row.locale}\0${row.lookupNormalized}`;
  assert.ok(!keys.has(key), key); keys.add(key);
  const data = contextSourceAliases[row.locale].find(item => item.sourceTitle === row.label);
  assert.equal(data.family, row.family);
  assert.equal(data.target, row.target);
  assert.equal(row.decision, "APPROVE_CONTEXTUAL_REFERENCE_ONLY");
  assert.equal(row.sourceDecision, "PASS");
  assert.notEqual(row.sourceIdentityMode, "redirect_fragment_scope_unverified");
  if (row.sourceIdentityMode === "exact_authored_non_fragment_redirect_listed_by_primary_target") {
    for (const sha of row.metadataSha256) {
      const url = new URL(manifest.snapshots[sha].requestUrl);
      assert.equal(url.searchParams.get("rdshow"), "!fragment");
      assert.ok(url.searchParams.get("rdprop").split("|").includes("fragment"));
    }
  }
  assert.equal(readSearchQuery(row.query), row.query, "A qualified query must reach the server without truncation");
  const orientations = row.family === "tarot-card" ? ["", "upright", "reversed"] : [""];
  for (const orientation of orientations) {
    const query = row.query + (orientation ? ` ${orientation}` : "");
    const answers = contextSourceAnswers(query, row.locale, true, "en", undefined, now);
    assert.equal(answers.length, 1, query);
    const answer = answers[0];
    assert.equal(answer.sourceTitle, row.label);
    assert.equal(answer.sourceLocale, row.locale);
    assert.equal(answer.locale, "en");
    assert.ok(answer.answer.length > 25);
    assert.equal(new URL(answer.href, "https://www.naksharix.com").pathname, answer.path);
    assert.deepEqual(contextSourceAnswers(query, row.locale, false, "en", undefined, now), []);
    assert.deepEqual(contextSourceAnswers(query, "unregistered", true, "en", undefined, now), []);
    queries++;
    if (row.family === "tarot-card") {
      assert.equal(answer.href, `/tarot#tarot-card-${row.target}`);
      const card = tarotReferenceCards("en").find(item => item.id === `tarot-card-${row.target}`);
      assert.equal(answer.heading, card.name);
      if (orientation) assert.equal(answer.answer, card[orientation]);
      else assert.ok(answer.answer.includes(card.upright) && answer.answer.includes(card.reversed));
    } else if (row.family === "rashi") {
      assert.equal(answer.href, `/horoscope/${row.target}`);
      assert.equal(answer.answer, zodiacIntroduction(zodiacSigns.find(sign => sign.slug === row.target)));
    } else if (row.family === "tithi") {
      assert.equal(answer.href, `/panchang#panchang-tithi-${row.target}`);
      assert.match(answer.answer, /lunar day measured by the Moon/u);
      assert.match(answer.answer, /local Tithi/u);
    } else if (row.family === "nakshatra") assert.equal(answer.href, `/nakshatra/${row.target}`);
    else if (row.family === "graha") assert.equal(answer.href, `/transits#lunar-node-${row.target}`);
    else {
      assert.equal(answer.path, "/festival-calendar");
      assert.match(answer.href, /^\/festival-calendar#observance-/u);
      assert.match(answer.answer, /^The India-reference calendar lists /u);
      assert.match(answer.answer, /Check a local Panchang/u);
      assert.deepEqual(contextSourceAnswers(query, row.locale, true, "en", undefined, new Date("2030-01-01T00:00:00Z")), []);
      if (row.target === "Jagannath Rath Yatra") {
        assert.equal(row.queryPrefix, "puri festival");
        assert.match(answer.heading, /Puri/u);
        assert.deepEqual(contextSourceAnswers(`india festival ${row.label}`, row.locale, true, "en", undefined, now), []);
      }
    }
  }
  for (const query of [row.label, `not ${row.query}`, `${row.query} stock price`, `${row.query} today`, `${row.query} 2040`, `${row.query} booking`, `${row.query} guaranteed`]) {
    assert.deepEqual(contextSourceAnswers(query, row.locale, true, "en", undefined, now), [], query);
    rejectedQueries++;
  }
  // Source language never determines the Tarot reading language when the user
  // has independently chosen an interface/reading language.
  if (row.family === "tarot-card") {
    for (const base of ["en", "hi", "hinglish"]) {
      const [answer] = contextSourceAnswers(`${row.query} reversed`, row.locale, true, base, undefined, now);
      const card = tarotReferenceCards(base).find(item => item.id === `tarot-card-${row.target}`);
      assert.equal(answer.locale, tarotLang(base));
      assert.equal(answer.heading, card.name);
      assert.equal(answer.answer, card.reversed);
      assert.equal(answer.sourceLocale, row.locale);
      readerLanguageChecks++;
    }
    const [spanish] = contextSourceAnswers(`${row.query} upright`, row.locale, true, "hi", "es", now);
    const card = tarotReferenceCards("es").find(item => item.id === `tarot-card-${row.target}`);
    assert.equal(spanish.locale, "es");
    assert.equal(spanish.heading, card.name);
    assert.equal(spanish.answer, card.upright);
    readerLanguageChecks++;
  }
}
for (const row of manifest.holds) {
  assert.equal(row.decision, "HOLD");
  assert.deepEqual(contextSourceAnswers(row.query, row.locale, true, "en", undefined, now), [], `${row.label}: ${row.semanticReason}`);
  assert.deepEqual(contextSourceAnswers(row.label, row.locale, true, "en", undefined, now), []);
  rejectedQueries += 2;
}
for (const locale of ["constructor", "__proto__", "toString"]) {
  assert.deepEqual(contextSourceAnswers("tarot La Mort", locale, true), []);
}
const search = fs.readFileSync("app/search/page.tsx", "utf8");
assert.ok(search.includes("contextSourceAnswers(query, searchLanguage, previewEnabled, locale, preview?.code)"));
assert.ok(search.indexOf("...contextSourceAnswers(") < search.indexOf("...tarotCardAnswers("),
  "Verified source metadata must survive href dedup when a generic card matcher also recognizes the title");
assert.ok(search.includes('robots: { index: false, follow: true }'));
assert.ok(fs.readFileSync("app/horoscope/[sign]/page.tsx", "utf8").includes("{zodiacIntroduction(sign)}"));
console.log(JSON.stringify({ ...manifest.counts, queries, rejectedQueries, readerLanguageChecks,
  previewGatesPreserved: true, originalBareUsePromotions: 0, nativeApprovalsAdded: 0, productionUseClaimed: false }));
