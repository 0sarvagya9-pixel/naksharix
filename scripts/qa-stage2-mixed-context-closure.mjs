import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {collectReviewedMixedContexts} from "./localization-mixed-context-closure.mjs";
const read=file=>readFileSync(file,"utf8");
const rows=collectReviewedMixedContexts(read);
assert.equal(rows.length,3);
assert.equal(new Set(rows.map(r=>r.id)).size,3);
for(const row of rows){
 assert.ok(row.sourceOnly&&!row.nativeApproved&&!row.releaseAuthorized);
 assert.deepEqual([...row.source.matchAll(/\{(\w+)\}/gu)].map(m=>m[1]).sort(),Object.keys(row.slots).sort());
 assert.match(row.syntaxSha256,/^[a-f0-9]{64}$/);
 assert.match(row.fileSha256,/^[a-f0-9]{64}$/);
 const shifted=collectReviewedMixedContexts(f=>f===row.sourceRef.split("#")[0]?"// harmless movement\n"+read(f):read(f)).find(r=>r.id===row.id);
 assert.equal(shifted.id,row.id);assert.equal(shifted.sourceSha256,row.sourceSha256);assert.equal(shifted.syntaxSha256,row.syntaxSha256);
}
for(const [file,from,to] of [
 ["components/footer.tsx","new Date().getFullYear()","getPrivateYear()"],
 ["app/learn/page.tsx","course.pricePaise/100","course.pricePaise/10"],
 ["app/panchang/page.tsx","dateTime={change.endsAtUtc}","dateTime={change.startsAtUtc}"],
 ["app/panchang/page.tsx",", then {change.to}",", before {change.to}"]
]){
 const src=read(file);assert.ok(src.includes(from));assert.throws(()=>collectReviewedMixedContexts(f=>f===file?src.replace(from,to):read(f)),/Reviewed mixed context changed/);
}
const args=process.argv.slice(2);
if(args.length){
 assert.equal(args.length,2);
 const old=JSON.parse(read(args[0])),current=JSON.parse(read(args[1]));
 const map=new Map(current.units.map(u=>[u.id,u]));
 for(const u of old.units)assert.deepEqual(map.get(u.id),u);
 for(const [locale,pack] of Object.entries(old.seedTranslations))for(const [id,row] of Object.entries(pack))assert.deepEqual(current.seedTranslations[locale][id],row);
 assert.equal(current.units.length,old.units.length+3);
 assert.deepEqual(current.royalEditorial,old.royalEditorial);
 assert.equal(current.extractionEvidence.unresolvedJsx.length,0);
 assert.equal(current.extractionEvidence.resolvedMixedJsxContexts.records.length,3);
 for(const r of current.extractionEvidence.resolvedMixedJsxContexts.records){
  assert.equal(map.get(r.id).sourceSha256,r.sourceSha256);
  assert.ok(r.retainedFragmentIds.length&&r.retainedFragmentIds.every(id=>map.has(id)));
  assert.ok(old.extractionEvidence.unresolvedJsx.some(x=>x.sourceRef===r.originalHold.sourceRef));
 }
}
console.log("S217_MIXED_CONTEXT_SOURCE_PASS "+JSON.stringify({reviewedContexts:rows.length,oldFragmentsPreserved:true,negativeCases:4,corpusDeltaVerified:args.length===2,nativeApproved:false,releaseAuthorized:false}));
