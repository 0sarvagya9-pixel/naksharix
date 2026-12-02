import assert from "node:assert/strict";
import {inScopeLanguageRegistry,deferredLanguageCodes,languageRegistry} from "../lib/global-languages.mjs";
const indicTargets=new Set(["brx","sat","mni","doi"]);
const special=new Set(["en","hinglish",...indicTargets]);
const standard=inScopeLanguageRegistry.filter(x=>!special.has(x.code));
const indic=inScopeLanguageRegistry.filter(x=>indicTargets.has(x.code));
const shards=[];
for(let i=0;i<standard.length;i+=9){
 const codes=standard.slice(i,i+9).map(x=>x.code);
 shards.push({shard:"scope-"+String(shards.length+1).padStart(2,"0"),locales:codes.join(",")});
}
const scheduled=shards.flatMap(x=>x.locales.split(",")).concat(indic.map(x=>x.code),["en","hinglish"]);
assert.equal(languageRegistry.length,144);
assert.equal(inScopeLanguageRegistry.length,140);
assert.equal(new Set(scheduled).size,140);
assert.deepEqual([...scheduled].sort(),inScopeLanguageRegistry.map(x=>x.code).sort());
assert.ok(deferredLanguageCodes.every(x=>!scheduled.includes(x)));
console.log(JSON.stringify({catalog:144,inScope:140,deferred:deferredLanguageCodes,standardMatrix:{include:shards},indicMatrix:{include:indic.map(x=>({locale:x.code}))},sourceOnly:["en"],authoredHinglish:["hinglish"],nativeReviewPassed:0}));
