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
const formatterModule={exports:{}};
const formatterCompiled=ts.transpileModule(read("lib/localization/public-copy-formatter.ts"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
new Function("module","exports","require",formatterCompiled)(formatterModule,formatterModule.exports,name=>{throw Error("Public copy formatter must not import locale data: "+name);});
const compiled=ts.transpileModule(copyBoundary,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
const mod={exports:{}};
const mockReview={status:"REVIEW_RECEIPTS_VERIFIED_PREVIEW_ONLY",releaseAuthorized:false,packs:{de:{"Explore more":"Mehr entdecken – geprüft"}}};
new Function("module","exports","require",compiled)(mod,mod.exports,name=>{
 if(name==="server-only")return {};
 if(name.endsWith("/public-copy-formatter"))return formatterModule.exports;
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

// The same selected payload must preserve all existing core-language switches,
// while a regional preview receives no other region's full public-copy pack.
const {selectPublicCopyPacks}=mod.exports;
const {createPublicCopyFormatter}=formatterModule.exports;
assert.equal(selectPublicCopyPacks(preview,false),undefined);
assert.equal(selectPublicCopyPacks(undefined,false),undefined);
const core=JSON.parse(read("lib/localization/core-language-packs.json"));
const sources=new Set([...Object.values(data.packs),...Object.values(expansion.packs),mockReview.packs.de].flatMap(pack=>Object.keys(pack)));
for(const source of ["Explore","Private preview label","Editorial preview label","Unknown source label","toString"])sources.add(source);
let parityChecks=0;
for(const code of [undefined,...Object.keys(core.packs).filter(code=>!["en","hi","hinglish"].includes(code))]){
 const selectedPreview=code?{...preview,code,copy:core.packs[code]}:undefined;
 const selected=selectPublicCopyPacks(selectedPreview,true);
 for(const key of Object.keys(selected.packs))assert.ok(["hi","hinglish",code].includes(key));
 for(const group of [selected.draftPacks,selected.reviewedPacks])assert.ok(Object.keys(group).every(key=>key===code));
 for(const locale of ["en","hi","hinglish"]){
  const client=createPublicCopyFormatter(locale,selectedPreview,true,selected);
  const server=mod.exports.createPublicCopy(locale,selectedPreview,true);
  const production=createPublicCopyFormatter(locale,selectedPreview,false,selected);
  for(const source of sources){
   assert.equal(client.tx(source),server.tx(source),`${code??"core"}:${locale}:${source}`);
   assert.deepEqual(client.attrs(source),server.attrs(source));
   assert.equal(production.tx(source),source);
   assert.deepEqual(production.attrs(source),{});
   parityChecks++;
  }
 }
}
console.log(JSON.stringify({result:"SELECTED_PUBLIC_COPY_PARITY_PASS",parityChecks,productionPackPayload:false,immediateCoreSwitches:["en","hi","hinglish"]}));
