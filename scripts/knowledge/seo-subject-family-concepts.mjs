/** Broad subject identities with explicit source and qualifier boundaries. */
import assert from "node:assert/strict";

export const subjectFamilyIds = ["festival-family:kumbh-mela", "ritual-family:vishnu-worship",
  "ritual-family:shanti", "ritual-family:graha-shanti"];
const evidence = "docs/seo-subject-family-sources.json";
const adapter = "scripts/knowledge/seo-subject-family-concepts.mjs";

export function sourceSubjectFamilyConcepts({read}) {
  const source = JSON.parse(read(evidence));
  assert.equal(source.version, 1, "Subject-family source format changed");
  assert.deepEqual(source.admission, {relationship: "subject-family", keywordGeneration: false,
    nativeApproval: false, usagePromotion: false, runtimePublication: false}, "Subject-family admission boundary changed");
  assert.deepEqual(source.concepts.map(row => row.id), subjectFamilyIds, "Subject-family identities changed");
  const authorities = new Map(source.sources.map(row => [row.id, row]));
  assert.equal(authorities.size, source.sources.length, "Duplicate subject-family source");
  const domains = new Set(["simhasthamahakumbh.maharashtra.gov.in", "news.tirumala.org", "www.sringeri.net"]);
  for (const row of authorities.values()) {
    const url = new URL(row.url);
    assert(url.protocol === "https:" && domains.has(url.hostname) && !url.username && !url.password,
      "Unrecognized subject-family authority");
    assert(row.publisher.trim() && row.title.trim() && row.observed && row.summary.trim(), "Missing primary-source record");
  }
  return source.concepts.map(row => {
    assert(row.kind === (row.id.startsWith("festival-family:") ? "festival-family" : "ritual-family"),
      "Subject-family kind changed");
    assert(row.label.trim() && row.definition.trim() && row.relationScope.trim() && row.classificationBasis.trim(),
      "Missing subject-family semantics");
    assert(row.sourceIds.length && row.sourceIds.every(id => authorities.has(id)), "Unresolved subject-family provenance");
    assert.deepEqual(row.parent, row.id === "ritual-family:graha-shanti" ? "ritual-family:shanti" : null,
      "Subject-family parent changed");
    assert(row.relatedExistingIds.length && row.notEquivalentTo.length
      && row.notEquivalentTo.every(id => row.relatedExistingIds.includes(id)), "Missing subject distinction");
    return {id: row.id, kind: row.kind, label: row.label, evidence, availability: "reference", targets: {},
      parent: row.parent, registryStatus: "active", sourceDependencies: [adapter],
      attributes: {definition: row.definition, relationScope: row.relationScope, classificationBasis: row.classificationBasis,
        sourceIds: row.sourceIds, sourceURLs: row.sourceIds.map(id => authorities.get(id).url),
        relatedExistingIds: row.relatedExistingIds, notEquivalentTo: row.notEquivalentTo,
        admission: {...source.admission}}};
  });
}
