import {createHash} from "node:crypto";
import {inspectEdition} from "./bundle.mjs";

const hash=value=>createHash("sha256").update(value).digest("hex");

export function editionFromCorpus(manifest,corpus,selection){
 if(corpus?.schemaVersion!==1||!Array.isArray(corpus.units)||hash(JSON.stringify(corpus.units))!==corpus.corpusSha256)
   throw Error("Invalid source corpus digest");
 if(corpus.royalEditorial?.fingerprint!==manifest.fingerprint)throw Error("Royal sources changed; refreeze the source corpus");
 if(selection?.schemaVersion!==1||selection.corpusSha256!==corpus.corpusSha256||
    !corpus.targetLocales?.includes(selection.locale)||!selection.entries||!selection.conflicts)
   throw Error("Require a reconciled, in-scope selection for this exact corpus");
 const source=new Map(corpus.units.map(unit=>[unit.id,unit])),entries=[],disputed=[];
 // These registry namespaces have explicit astronomical referents. A bare
 // generic word (for instance "Sign") establishes no such equivalence.
 const namedEntities=new Map(corpus.units.filter(unit=>/^zodiac\.[a-z]+$|^mobile\.shell\.star\d+$/u.test(unit.id))
   .map(unit=>[unit.source,unit]));
 for(const unit of manifest.units){
   const binding=corpus.royalEditorial.bindings[unit.id],record=source.get(binding?.id);
   if(!record||record.source!==unit.text.trim()||record.sourceSha256!==hash(record.source)||
      record.sourceSha256!==binding.sourceSha256||binding.royalSourceHash!==unit.sourceHash)
     throw Error("Incorrect corpus binding: "+unit.id);
   if(Object.hasOwn(selection.conflicts,record.id)){disputed.push(unit.id);continue;}
   let origin=record,row=selection.entries[origin.id];
   const entity=unit.kind==="term"&&!unit.slots.length?namedEntities.get(record.source):undefined;
   if(!row&&entity){
     if(Object.hasOwn(selection.conflicts,entity.id)){disputed.push(unit.id);continue;}
     origin=entity;row=selection.entries[origin.id];
   }
   if(!row||typeof row.text!=="string"||row.sourceSha256!==record.sourceSha256||row.sourceSha256!==origin.sourceSha256)continue;
   // The public corpus normalizes edge whitespace. Restore literal separators
   // used when the author concatenates labels with computed report values.
   const leading=unit.text.match(/^\s*/u)[0],trailing=unit.text.match(/\s*$/u)[0];
   entries.push({id:unit.id,sourceHash:unit.sourceHash,text:leading+row.text.trim()+trailing,
     sourceId:origin.id,corpusSha256:selection.corpusSha256,
     ...(entity&&origin.id===entity.id&&row.text.trim()===record.source?{retained:true}:{})});
 }
 const candidate={version:1,locale:selection.locale,entries};
 const {valid,missing,invalid}=inspectEdition(manifest,candidate);
 return {...candidate,entries:entries.filter(row=>valid.has(row.id)),missingIds:missing.map(unit=>unit.id),
   disputedIds:disputed,invalid,releaseAuthorized:false,nativeReviewPassed:0};
}
