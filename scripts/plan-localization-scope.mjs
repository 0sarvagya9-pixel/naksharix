import assert from "node:assert/strict";
import fs from "node:fs";
import {inScopeLanguageRegistry,deferredLanguageCodes,languageRegistry} from "../lib/global-languages.mjs";
const indicTargets=new Set(["hi","bn","te","mr","ta","ur","gu","kn","or","ml","pa","as","mai","sa","ne","ks","sd","brx","sat","mni","doi","kok"]);
const authoredOnly=new Set(["en","hinglish"]);
const special=new Set([...authoredOnly,...indicTargets]);
const codes=inScopeLanguageRegistry.map(x=>x.code);
assert.equal(languageRegistry.length,144);
assert.equal(codes.length,140);
assert.equal(new Set(codes).size,140);
assert.equal(indicTargets.size,22);
assert.deepEqual([...indicTargets].sort(),inScopeLanguageRegistry.filter(x=>x.group==="scheduled-indian").map(x=>x.code).sort());
assert.ok(deferredLanguageCodes.every(x=>!codes.includes(x)));
const arg=name=>{const i=process.argv.indexOf(name);return i<0?undefined:process.argv[i+1];};
const coveragePath=arg("--coverage"),corpusPath=arg("--corpus");
const continuation=JSON.parse(fs.readFileSync(new URL("../.github/localization/continue.json",import.meta.url),"utf8"));
const standardShardSize=Number(arg("--standard-shard-size")??continuation.standardShardSize??2);
assert.ok([1,2].includes(standardShardSize),"Standard shard size must be one or two locales");
const modelBlocked=new Set((arg("--blocked-model-locales")??"").split(",").filter(Boolean));
assert.ok([...modelBlocked].every(code=>codes.includes(code)&&!special.has(code)),"Blocked model locale must be an in-scope standard locale");
assert.equal(Boolean(coveragePath),Boolean(corpusPath),"Supply coverage and corpus together");
let rows=new Map(), sourceUnits=null, corpusSha256=null;
if(coveragePath){
 const coverage=JSON.parse(fs.readFileSync(coveragePath,"utf8"));
 const corpus=JSON.parse(fs.readFileSync(corpusPath,"utf8"));
 assert.equal(coverage.status,"DRAFT_ONLY");
 assert.equal(coverage.releaseAuthorized,false);
 assert.equal(coverage.nativeReviewPassed,0);
 assert.equal(coverage.inScopeCount,140);
 assert.equal(coverage.catalogCount,144);
 assert.deepEqual([...coverage.deferredLocales].sort(),[...deferredLanguageCodes].sort());
 assert.equal(corpus.schemaVersion,1);
 assert.deepEqual(corpus.targetLocales,codes);
 assert.ok(Array.isArray(corpus.units));
 sourceUnits=corpus.units.length; corpusSha256=corpus.corpusSha256;
 assert.match(corpusSha256,/^[a-f0-9]{64}$/);
 assert.equal(coverage.sourceUnits,sourceUnits);
 assert.equal(coverage.coverage.length,140);
 for(const row of coverage.coverage){
  assert.ok(codes.includes(row.locale)&&!rows.has(row.locale),"Unknown or duplicate locale");
  assert.equal(row.sourceUnits,sourceUnits);
  assert.ok(Number.isSafeInteger(row.draftEntries)&&row.draftEntries>=0);
  assert.ok(Number.isSafeInteger(row.missing)&&row.missing>=0);
  assert.equal(row.draftEntries+row.missing,sourceUnits);
  assert.equal(row.nativeReviewPassed,0);
  if(row.missingWithoutConflicts!==undefined){
   assert.ok(Number.isSafeInteger(row.missingWithoutConflicts)&&row.missingWithoutConflicts>=0);
   assert.ok(Number.isSafeInteger(row.missingWithConflicts)&&row.missingWithConflicts>=0);
   assert.equal(row.missingWithoutConflicts+row.missingWithConflicts,row.missing);
  }
  rows.set(row.locale,row);
 }
 assert.equal(rows.size,140);
 assert.equal([...rows.values()].reduce((s,r)=>s+r.draftEntries,0),coverage.draftEntries);
 assert.equal([...rows.values()].reduce((s,r)=>s+r.missing,0),coverage.missing);
}
const missing=code=>rows.size?rows.get(code).missing:null;
const inferableMissing=code=>rows.size?(rows.get(code).missingWithoutConflicts??missing(code)):null;
const needsInference=code=>!modelBlocked.has(code)&&(!rows.size||inferableMissing(code)>0);
const byGap=(a,b)=>(inferableMissing(b.code)??0)-(inferableMissing(a.code)??0)||codes.indexOf(a.code)-codes.indexOf(b.code);
const standard=inScopeLanguageRegistry.filter(x=>!special.has(x.code)&&needsInference(x.code)).sort(byGap);
const indic=inScopeLanguageRegistry.filter(x=>indicTargets.has(x.code)&&needsInference(x.code)).sort(byGap);
const shards=[];
// Configurable one- or two-locale shards preserve bounded missing-only inference.
// Single-locale shards give slow language pairs independent runtime budgets.
for(let i=0;i<standard.length;i+=standardShardSize){
 const pair=standard.slice(i,i+standardShardSize).map(x=>x.code);
 shards.push({shard:"bulk-"+pair.join("-"),locales:pair.join(",")});
}
const completedMachineLocales=codes.filter(code=>!authoredOnly.has(code)&&missing(code)===0);
const blockedMachineLocales=codes.filter(code=>!authoredOnly.has(code)&&modelBlocked.has(code)&&missing(code)!==0);
const heldConflictOnlyLocales=codes.filter(code=>!authoredOnly.has(code)&&!modelBlocked.has(code)&&missing(code)>0&&inferableMissing(code)===0);
const scheduled=shards.flatMap(x=>x.locales.split(",")).concat(indic.map(x=>x.code),[...authoredOnly],completedMachineLocales,blockedMachineLocales,heldConflictOnlyLocales);
assert.equal(scheduled.length,140);
assert.equal(new Set(scheduled).size,140);
assert.deepEqual([...scheduled].sort(),[...codes].sort());
assert.ok(deferredLanguageCodes.every(x=>!scheduled.includes(x)));
console.log(JSON.stringify({catalog:144,inScope:140,deferred:deferredLanguageCodes,corpusSha256,sourceUnits,
 standardMatrix:{include:shards},indicMatrix:{include:indic.map(x=>({locale:x.code}))},
 standardJobs:shards.length,indicJobs:indic.length,scheduledMachineLocales:standard.length+indic.length,
 completedMachineLocales,modelSupportBlocked:blockedMachineLocales.map(code=>({code,missing:missing(code),missingWithoutConflicts:inferableMissing(code)})),
 heldConflictOnlyLocales,sourceOnly:["en"],authoredHinglish:["hinglish"],
 authoredMissing:[...authoredOnly].filter(code=>missing(code)>0).map(code=>({code,missing:missing(code)})),
 nativeReviewPassed:0,releaseAuthorized:false}));
