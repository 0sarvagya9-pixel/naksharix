import assert from "node:assert/strict";
import fs from "node:fs";
import { sourceLoader } from "./qa-browser-module-loader.mjs";

const load = sourceLoader({});
const { redirectSourceAliases } = load("lib/search/redirect-source-aliases.ts");
const { redirectSourceAnswers } = load("lib/search/redirect-source-answers.ts");
const { normalizeSearchTerm } = load("lib/search/public-search.ts");
const { tarotReferenceCards, tarotLang } = load("lib/astrology/tarot-reading.ts");
const { tithis } = load("lib/astrology/own-engine/panchang-lunar.ts");
const manifest = JSON.parse(fs.readFileSync("docs/seo-redirect-alias-sources.json", "utf8"));
const literal = JSON.parse(fs.readFileSync("docs/seo-reference-title-sources.json", "utf8"));
const literalKeys = new Set(literal.rows.map(row => `${row.locale}\0${row.normalized}`));
const manifestKeys = new Set();
let tarotQueries = 0, tithiQueries = 0, pakshaQualified = 0;

for (const row of manifest.rows) {
  const key = `${row.locale}\0${row.normalized}`;
  assert.ok(!manifestKeys.has(key), key);
  manifestKeys.add(key);
  assert.ok(!literalKeys.has(key), key);
  assert.equal(normalizeSearchTerm(row.label), row.lookupNormalized);
  assert.notEqual(normalizeSearchTerm(row.articleTitle), row.lookupNormalized);
  assert.equal(row.runtimeGate, "preview_only");
  assert.ok(["official_target_metadata_snapshot_with_authored_redirect_list", "authored_redirect_page_revision", "pinned_article_identity_text", "pinned_article_web_readback"].includes(row.evidenceMode));
  assert.equal(row.license, "CC-BY-SA-4.0");
  assert.equal(row.entityLicense, "CC0-1.0");
  if (row.evidenceMode === "pinned_article_web_readback") {
    assert.equal(row.upstreamStatus, null);
    assert.equal(row.targetMetadataHttpStatus, 200);
    assert.equal(row.sourceRequestStatus, "successful_web_readback_http_status_not_exposed");
  } else {
    assert.equal(row.upstreamStatus, 200);
  }
  if (row.evidenceMode === "authored_redirect_page_revision") {
    assert.ok(Number.isSafeInteger(row.redirectRevision) && row.redirectRevision > 0);
    assert.equal(new URL(row.redirectRevisionUrl).searchParams.get("oldid"), String(row.redirectRevision));
    assert.match(row.targetSnapshotSha256, /^[a-f0-9]{64}$/u);
  } else {
    assert.equal(row.redirectRevision, null);
  }
  if (["pinned_article_identity_text", "pinned_article_web_readback"].includes(row.evidenceMode)) {
    assert.equal(row.redirectUrl, null);
    assert.equal(row.pinnedIdentityRevision, row.articleRevision);
    assert.match(row.identityTextSha256, /^[a-f0-9]{64}$/u);
  }
  if (row.evidenceMode === "pinned_article_web_readback") assert.equal(row.snapshotTransport, "web_open_tool_readback_not_raw_http_body");
  assert.equal(row.exactRetrievalTime, null);
  assert.ok(Number.isSafeInteger(row.articleRevision) && row.articleRevision > 0);
  assert.match(row.snapshotSha256, /^[a-f0-9]{64}$/u);
  assert.match(row.entitySha256, /^[a-f0-9]{64}$/u);
  assert.ok(Number.isFinite(Date.parse(row.retrievalUpperBound)));
  assert.equal(new URL(row.articleRevisionUrl).searchParams.get("oldid"), String(row.articleRevision));
  const data = redirectSourceAliases[row.locale]?.find(item => item.sourceTitle === row.label);
  assert.ok(data, key);
  assert.equal(data.target, row.target);
  assert.equal(data.family, row.family);
  assert.equal(data.paksha, row.paksha);
  assert.equal(data.requiresTithiContext, row.requiresTithiContext);

  const orientations = row.family === "tarot-card" ? ["", "upright", "reversed"] : [""];
  for (const orientation of orientations) {
    const query = row.family === "tarot-card" ? `tarot ${row.label} ${orientation}` : row.query ?? row.label;
    const answers = redirectSourceAnswers(query, row.locale, true);
    assert.equal(answers.length, 1, query);
    const [answer] = answers;
    assert.equal(answer.href, row.href);
    assert.equal(answer.sourceTitle, row.label);
    assert.equal(answer.sourceLocale, row.locale);
    assert.deepEqual(redirectSourceAnswers(query, row.locale, false), []);
    assert.deepEqual(redirectSourceAnswers(query, "unregistered", true), []);
    assert.deepEqual(redirectSourceAnswers(`${query} stock price`, row.locale, true), []);
    if (row.family === "tarot-card") {
      const display = row.locale === "es" ? "es" : row.locale === "hi" ? "hi" : "en";
      const card = tarotReferenceCards(display).find(item => item.id === `tarot-card-${row.target}`);
      assert.equal(answer.locale, tarotLang(display));
      assert.equal(answer.heading, card.name);
      assert.ok(answer.answer.includes(orientation === "reversed" ? card.reversed : card.upright));
      assert.deepEqual(redirectSourceAnswers(row.label, row.locale, true), []);
      assert.deepEqual(redirectSourceAnswers(`not tarot ${row.label}`, row.locale, true), []);
      tarotQueries++;
    } else {
      assert.equal(answer.locale, "en");
      const positions = tithis.flatMap((name, i) => name.toLowerCase() === row.target && (row.paksha !== "shukla" || i < 15) ? [i] : []);
      assert.ok(positions.length > 0);
      for (const index of positions) assert.ok(answer.answer.includes(`${index * 12}°–${(index + 1) * 12}°`));
      if (row.paksha === "shukla") {
        assert.match(answer.heading, /^Shukla /u);
        assert.ok(!answer.answer.includes("Krishna Paksha"));
        assert.ok(!answer.answer.includes("336°–348°"));
        pakshaQualified++;
      }
      if (["amavasya", "purnima"].includes(row.target)) assert.match(answer.answer, /distinct from the instant/u);
      assert.deepEqual(redirectSourceAnswers(`${query} 2040`, row.locale, true), []);
      if (row.requiresTithiContext) {
        assert.deepEqual(redirectSourceAnswers(row.label, row.locale, true), []);
        assert.equal(redirectSourceAnswers(`तिथि ${row.label}`, row.locale, true)[0]?.href, row.href);
        assert.equal(redirectSourceAnswers(`${row.label} tithi`, row.locale, true)[0]?.href, row.href);
      }
      tithiQueries++;
    }
  }
}

assert.equal(Object.values(redirectSourceAliases).flat().length, manifest.rows.length);
for (const row of manifest.holds) {
  const label = row.label ?? row.matches[0].name;
  const query = row.family === "tarot-card" ? `tarot ${label}` : label;
  assert.deepEqual(redirectSourceAnswers(query, row.locale, true), []);
}
for (const locale of ["constructor", "__proto__", "toString"]) assert.deepEqual(redirectSourceAnswers("tarot The Popess", locale, true), []);

// Actual reader preferences can differ from the source-name language.
for (const base of ["en", "hi", "hinglish"]) {
  const [answer] = redirectSourceAnswers("tarot The Popess reversed", "en", true, base);
  const card = tarotReferenceCards(base).find(item => item.id === "tarot-card-the-high-priestess");
  assert.equal(answer.locale, tarotLang(base));
  assert.equal(answer.heading, card.name);
  assert.equal(answer.answer, card.reversed);
  assert.equal(answer.sourceLocale, "en");
}
const [spanish] = redirectSourceAnswers("tarot El Hierofante upright", "es", true, "hi", "es");
assert.equal(spanish.locale, "es");
assert.equal(spanish.heading, "El Sumo Sacerdote");
assert.equal(spanish.sourceTitle, "El Hierofante");
assert.equal(spanish.sourceLocale, "es");
const [spanishSourceHindiReader] = redirectSourceAnswers("tarot El Hierofante upright", "es", true, "hi");
assert.equal(spanishSourceHindiReader.locale, "hi");
assert.equal(spanishSourceHindiReader.sourceLocale, "es");

console.log(JSON.stringify({
  aliases: manifest.rows.length, tarotAliases: manifest.counts.byFamily["tarot-card"],
  tithiAliases: manifest.counts.byFamily.tithi, tarotOrientationQueries: tarotQueries,
  tithiQueries, pakshaQualified, heldSourceCases: manifest.holds.length,
  semanticConflictsRejected: manifest.counts.semanticConflictsRejected,
  allPreviewGatesPreserved: true, literalTitleCorpusUnchanged: literal.rows.length,
  applicationUseAsserted: false, nativeAcceptanceAsserted: false,
}));
