import assert from "node:assert/strict";
import fs from "node:fs";
import {createRequire} from "node:module";
const read=path=>fs.readFileSync(path,"utf8");
const data=JSON.parse(read("lib/localization/public-copy.json"));
const expansion=JSON.parse(read("lib/localization/public-copy-expansion.json"));
const reviewedCount=Object.values(JSON.parse(read("lib/localization/public-copy-reviewed.json")).packs).reduce((sum,pack)=>sum+Object.keys(pack).length,0);
const copyBoundary=read("lib/localization/public-copy.ts");
// Exercise actual TypeScript implementation with an isolated synthetic reviewed pack.
const require=createRequire(import.meta.url),ts=require("typescript");
const compiled=ts.transpileModule(copyBoundary,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
const mod={exports:{}};
const mockReview={status:"REVIEW_RECEIPTS_VERIFIED_PREVIEW_ONLY",releaseAuthorized:false,packs:{de:{"Explore more":"Mehr entdecken – geprüft"}}};
new Function("module","exports","require",compiled)(mod,mod.exports,name=>{
 if(name.endsWith("/public-copy.json"))return data;
 if(name.endsWith("/public-copy-expansion.json"))return expansion;
 if(name.endsWith("/public-copy-reviewed.json"))return mockReview;
 throw Error("Unexpected public copy dependency "+name);
});
const preview={
 code:"de",
 direction:"ltr",
 copy:{explore:"Entdecken"},
 privatePublic:{"Private preview label":"Privater Vorschautext",Explore:"Fallback preview value"},
 editorialPublic:{"Editorial preview label":"Redaktioneller Vorschautext","Explore more":"Editorial preview value"}
};
assert.equal(mod.exports.createPublicCopy("en",preview,true).tx("Explore more"),"Mehr entdecken – geprüft");
assert.equal(mod.exports.createPublicCopy("en",preview,false).tx("Explore more"),"Explore more");
assert.equal(mod.exports.createPublicCopy("en",undefined,true).tx("Explore more"),"Explore more");
assert.equal(mod.exports.createPublicCopy("en",preview,true).tx("Unknown source label"),"Unknown source label");
const regional=mod.exports.createPublicCopy("de",preview,true);
const production=mod.exports.createPublicCopy("de",preview,false);
for(const [source,expected] of Object.entries({
 Explore:"Entdecken",
 "Private preview label":"Privater Vorschautext",
 "Editorial preview label":"Redaktioneller Vorschautext",
 "Unknown source label":"Unknown source label",
 toString:"toString"
})){
 assert.equal(regional.tx(source),expected,source);
 assert.equal(production.tx(source),source,source);
}
console.log(JSON.stringify({result:"PUBLIC_REVIEW_RUNTIME_PASS",syntheticChecks:14,reviewedEntries:reviewedCount,releaseAuthorized:false}));

const hinglish=mod.exports.createPublicCopy("hinglish",undefined,true);
const legacyProduction=mod.exports.createPublicCopy("hinglish",undefined,false);
for(const [source,translated] of Object.entries(data.packs.hinglish)){
 assert.equal(hinglish.tx(source),translated);
 assert.equal(legacyProduction.tx(source),source);
 if(translated!==source)assert.equal(hinglish.attrs(source).lang,"hi-Latn");
}
assert.equal(hinglish.tx("Our key services"),"Hamari mukhya services");
assert.equal(hinglish.tx("Report language"),"Report ki bhasha");
assert.equal(hinglish.tx("Unknown dynamic content"),"Unknown dynamic content");
console.log(JSON.stringify({result:"HINGLISH_PUBLIC_RUNTIME_PASS",sourceKeys:Object.keys(data.packs.hinglish).length,productionDraftLeak:false}));
