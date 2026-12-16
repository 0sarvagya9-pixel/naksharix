/** Source-only ontology completeness; no application/provider/database access. */
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {gunzipSync} from "node:zlib";
import {sourceLoader} from "./qa-browser-module-loader.mjs";
import {sourceReferenceConcepts} from "./knowledge/seo-reference-concepts.mjs";
import {subjectFamilyIds} from "./knowledge/seo-subject-family-concepts.mjs";
import {additionalEditorialConcepts} from "./knowledge/seo-editorial-concepts.mjs";
import {currentSourceInventory} from "./knowledge/current-source-inventory.mjs";
import {qualifyEntityRegistry} from "./knowledge/qualify-entity-registry.mjs";

const phaseKeys = ["new-moon", "waxing-crescent", "first-quarter", "waxing-gibbous",
  "full-moon", "waning-gibbous", "last-quarter", "waning-crescent"];
const additions = [...phaseKeys.map(key => "lunar-phase:" + key), "page:ai-astrologer", ...subjectFamilyIds];
const sha = bytes => createHash("sha256").update(bytes).digest("hex");

export function assertSourceOntology(document, registry = false) {
  const sourceQualification = registry ? qualifyEntityRegistry(document, currentSourceInventory()) : null;
  const rows = registry ? document.entities : document.topics;
  const topics = new Map(rows.map(row => [row.id, row]));
  assert.equal(topics.size, rows.length, "Duplicate canonical identity");
  const baseline = JSON.parse(gunzipSync(readFileSync("fixtures/knowledge/pr168-source-topics-v1.json.gz")));
  const load = sourceLoader(), read = file => readFileSync(file, "utf8");
  const editorial = additionalEditorialConcepts({load, read, establishedIds: new Set(baseline.topics.map(row => row.id))});
  const expected = [...baseline.topics.map(row => row.id), ...additions, ...editorial.map(row => row.id)].sort();
  if (registry) assert(expected.every(id => topics.has(id)), "Established source concept omitted");
  else assert.deepEqual([...topics.keys()].sort(), expected, "Source concept set changed");
  const sourceHashes = registry
    ? Object.fromEntries(Object.entries(document.sources).filter(([, row]) => row.revision === null).map(([key, row]) => [key, row.sha256]))
    : document.sourceDigests;
  const pin = file => assert.equal(sourceHashes[file], sha(readFileSync(file)), "Unpinned current source: " + file);
  ["scripts/knowledge/seo-reference-concepts.mjs", "lib/seo-lunar-phases.ts",
    "lib/search/answer-anchor.ts", "components/seo/seasonal-guides.tsx",
    "app/ai-astrologer/page.tsx", "lib/ai/feature-status.ts",
    "scripts/knowledge/seo-subject-family-concepts.mjs", "docs/seo-subject-family-sources.json"].forEach(pin);

  const {lunarPhaseGuide, lunarPhaseIds} = load("lib/seo-lunar-phases.ts");
  const {answerAnchor} = load("lib/search/answer-anchor.ts");
  for (const [index, key] of phaseKeys.entries()) {
    const row = topics.get("lunar-phase:" + key);
    assert.equal(registry ? row.semanticType : row.kind, "lunar-phase");
    assert.equal(row.availability, "reference");
    assert.deepEqual(row.targets, {}, "No implicit localized page publication");
    assert.equal(row.attributes.phase, lunarPhaseIds[index]);
    assert.equal(row.attributes.ordinal, index + 1);
    assert.equal(row.attributes.glyph.codePointAt(0), 0x1f311 + index);
    assert.equal(row.attributes.sourceURL, "https://science.nasa.gov/moon/moon-phases/");
    for (const locale of ["en", "hi"]) {
      const text = lunarPhaseGuide[lunarPhaseIds[index]][locale];
      assert.deepEqual(row.attributes.anchors[locale], {heading: text.heading, id: answerAnchor(text.heading),
        path: locale === "hi" ? "/hi/festival-calendar" : "/festival-calendar"});
    }
    if (registry) {
      assert.equal(row.status, "active");
      assert(document.edges.some(edge => edge.from === row.id && edge.to === "page:festival-calendar" && edge.relation === "parent"));
      assert(!document.edges.some(edge => edge.from === row.id && edge.to.startsWith("tithi:")), "Physical phase collapsed into ritual tithi");
    } else assert.equal(row.parent, "page:festival-calendar");
  }
  for (const id of ["tithi:amavasya", "tithi:purnima"]) assert(topics.has(id), "Historical tithi identity removed");
  const ai = topics.get("page:ai-astrologer");
  assert.equal(ai.availability, "indexed_source", "Historical page-identity classification changed");
  assert.deepEqual(ai.targets, {}, "Held AI page acquired an SEO publication target");
  assert.deepEqual(ai.attributes.publication, {status: "held", gateSource: "lib/ai/feature-status.ts",
    gate: "isAiAstrologerReady", indexability: "runtime_gated", guidance: "runtime_gated", environmentEvaluated: false});
  if (registry) assert.equal(ai.status, "held");
  else assert(document.candidates.every(row => !additions.includes(row.topic)), "Concept reconciliation generated phrases");

  for (const id of subjectFamilyIds) {
    const family = topics.get(id);
    assert.equal(family.availability, "reference");
    assert.deepEqual(family.targets, {}, "A broad subject acquired a publication target");
    assert.deepEqual(family.attributes.admission, {relationship: "subject-family", keywordGeneration: false,
      nativeApproval: false, usagePromotion: false, runtimePublication: false});
    assert(family.attributes.definition.trim() && family.attributes.relationScope.trim());
    assert(family.attributes.notEquivalentTo.every(target => topics.has(target)), "Unknown distinct subject");
    assert(family.attributes.relatedExistingIds.every(target => topics.has(target)), "Unknown related subject");
    if (registry) {
      assert.equal(family.route, null, "Subject-only identity has an application destination");
      assert(!document.edges.some(edge => edge.from === id && edge.relation === "same-as"), "Broad topic collapsed into a subtype");
    }
  }

  for (const entry of editorial) {
    const actual = topics.get(entry.id);
    assert.equal(registry ? actual.semanticType : actual.kind, "education");
    assert.equal(registry ? actual.labels.en : actual.label, entry.label);
    assert.equal(actual.availability, "indexed_source");
    assert.deepEqual(actual.targets, entry.targets, "Article acquired an unauthored locale");
    if (registry) {
      assert.equal(actual.route, entry.targets.en);
      assert(document.edges.some(edge => edge.from === entry.id && edge.to === "page:blog" && edge.relation === "parent"));
      [entry.evidence, ...entry.sourceDependencies].forEach(pin);
    } else assert.equal(actual.parent, "page:blog");
  }

  if (registry) {
    const {publicSearchCatalogue, publicSearchGuides} = load("lib/search/public-catalogue.ts");
    const {shopProducts} = load("lib/manual-catalogue.ts");
    const {nakshatraDirectory} = load("lib/nakshatra/directory.ts");
    const {zodiacSigns} = load("lib/zodiac.ts");
    const pageBindings = new Map([
      ["/learn", "page:learn"], ["/weekly-horoscope", "page:weekly-horoscope"],
      ["/yearly-horoscope", "page:yearly-horoscope"], ["/hi/grahan-2027", "page:grahan-2027"],
      ["/hi/free-kundli", "page:free-kundli"], ["/kundli-matching", "page:kundli-matching"],
      ["/weekly-love-horoscope", "page:weekly-love-horoscope"], ["/puja-calendar", "page:puja-calendar"],
      ["/kumbh-mela-2027", "page:kumbh-mela-2027"],
      ["/numerology-monthly-horoscope", "page:numerology-monthly-horoscope"],
    ]);
    assert.deepEqual(publicSearchGuides.map(row => row.href).sort(), [...pageBindings.keys()].sort());
    for (const guide of publicSearchGuides) {
      assert.equal(guide.entityId, pageBindings.get(guide.href));
      assert(Object.values(topics.get(guide.entityId).targets).includes(guide.href), "Guide URL is not an established locale target");
    }
    const catalogue = publicSearchCatalogue(shopProducts), byHref = new Map(catalogue.map(row => [row.href, row]));
    for (const [kind, prefix, sourceRows] of [["nakshatra", "/nakshatra/", nakshatraDirectory], ["rashi", "/horoscope/", zodiacSigns]]) {
      for (const row of sourceRows) {
        const consumer = byHref.get(prefix + row.slug), expectedId = kind + ":" + row.slug;
        assert.equal(consumer.entityId, expectedId);
        assert.equal(topics.get(expectedId).kind, kind);
        assert.equal(topics.get(expectedId).key, row.slug);
      }
    }
    for (const consumer of catalogue.filter(row => ["article", "product", "report"].includes(row.category))) {
      assert(topics.has(consumer.entityId), "Unresolved canonical search consumer: " + consumer.href);
    }
  }

  // The adapter must fail closed when the consumer or publication gate drifts.
  assert.throws(() => sourceReferenceConcepts({load: file => file === "lib/seo-lunar-phases.ts"
    ? {lunarPhaseGuide, lunarPhaseIds: [...lunarPhaseIds].reverse()} : load(file), read}), /Lunar phase identities/);
  assert.throws(() => sourceReferenceConcepts({load, read: file => file === "app/ai-astrologer/page.tsx"
    ? read(file).replace("robots: { index: ready, follow: true }", "robots: { index: true, follow: true }") : read(file)}), /AI publication gate/);
  assert.throws(() => sourceReferenceConcepts({load, read: file => file === "docs/seo-subject-family-sources.json"
    ? read(file).replace('"usagePromotion": false', '"usagePromotion": true') : read(file)}), /Subject-family admission boundary/);
  return {establishedConceptIds: expected.length, additiveConceptIds: additions, authoredArticleIds: editorial.map(row => row.id), sourceQualification,
    phraseGeneration: false, nativeApproval: false, providerOrEnvironmentRead: false};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const inventory = JSON.parse(readFileSync(process.argv[2], "utf8"));
  const registry = JSON.parse(readFileSync(process.argv[3], "utf8"));
  assertSourceOntology(inventory);
  console.log(JSON.stringify({result: "PASS", ...assertSourceOntology(registry, true)}));
}
