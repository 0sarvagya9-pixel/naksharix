import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {collectRoyalSources} from "./royal-editions/source.mjs";
import {editionFromCorpus} from "./royal-editions/from-corpus.mjs";
const corpus=JSON.parse(readFileSync(process.argv[2],"utf8"));
const {manifest}=collectRoyalSources();
// Use existing authored Hindi counterparts for this ingestion test. The fixture
// supplies no selection conflicts; separately exercise actual conflict withholding.
const selection={schemaVersion:1,locale:"hi",corpusSha256:corpus.corpusSha256,entries:corpus.seedTranslations.hi,conflicts:{}};
const recovered=editionFromCorpus(manifest,corpus,selection);
assert.ok(recovered.entries.length>0);assert.equal(recovered.entries.length+recovered.missingIds.length,manifest.units.length);
assert.equal(recovered.releaseAuthorized,false);
const row=recovered.entries.find(x=>x.text.includes("ल")&&x.text.includes("{arg"));
assert.ok(row,"Expected an actual authored Hindi template carrying calculation slots");
const disputed=editionFromCorpus(manifest,corpus,{...selection,conflicts:{[row.sourceId]:{}}});
assert.ok(disputed.disputedIds.includes(row.id));assert.ok(!disputed.entries.some(entry=>entry.id===row.id));
const stale={...selection.entries,[row.sourceId]:{...selection.entries[row.sourceId],sourceSha256:"wrong"}};
assert.ok(editionFromCorpus(manifest,corpus,{...selection,entries:stale}).missingIds.includes(row.id));
assert.throws(()=>editionFromCorpus(manifest,corpus,{...selection,corpusSha256:"wrong"}),/exact corpus/);
assert.throws(()=>editionFromCorpus(manifest,{...corpus,units:corpus.units.slice(1)},selection),/digest/);
const cancer=manifest.units.find(unit=>unit.kind==="term"&&unit.text==="Cancer"),entity=corpus.units.find(unit=>unit.id==="zodiac.cancer");
const spanish={schemaVersion:1,locale:"es",corpusSha256:corpus.corpusSha256,conflicts:{},entries:{"zodiac.cancer":{text:"Cáncer",sourceSha256:entity.sourceSha256}}};
const inherited=editionFromCorpus(manifest,corpus,spanish);
assert.equal(inherited.entries.find(row=>row.id===cancer.id)?.sourceId,"zodiac.cancer");
assert.equal(inherited.entries.find(row=>row.id===cancer.id)?.text,"Cáncer");
const direct=corpus.royalEditorial.bindings[cancer.id].id;
for(const disputedId of [direct,"zodiac.cancer"]){
 const held=editionFromCorpus(manifest,corpus,{...spanish,conflicts:{[disputedId]:{}}});
 assert.ok(held.disputedIds.includes(cancer.id)&&held.missingIds.includes(cancer.id));
}
console.log(JSON.stringify({royal:manifest.units.length,distinctCorpusIds:new Set(Object.values(corpus.royalEditorial.bindings).map(v=>v.id)).size,
  usableAuthoredHindiSeeds:recovered.entries.length,deferredOrMissing:recovered.missingIds.length,disputesWithheld:true,staleHashesWithheld:true}));
