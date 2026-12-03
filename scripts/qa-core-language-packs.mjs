import assert from "node:assert/strict";
import fs from "node:fs";
import { languageRegistry, existingLocale, inScopeLanguageRegistry, isDeferredLanguage } from "../lib/global-languages.mjs";
const core=JSON.parse(fs.readFileSync("lib/localization/core-language-packs.json","utf8"));
assert.equal(core.schemaVersion,1);
assert.equal(core.reviewStatus,"DRAFT_NATIVE_REVIEW_REQUIRED");
assert.equal(new Set(core.keys).size,16);
const known=new Set(languageRegistry.map(r=>r.code));
const english=core.packs.en;
let checked=0;
for(const [locale,copy] of Object.entries(core.packs)){
 assert.ok(known.has(locale),locale);
 assert.deepEqual(Object.keys(copy).sort(),[...core.keys].sort(),locale);
 for(const key of core.keys){
  assert.equal(typeof copy[key],"string",locale+":"+key);
  assert.ok(copy[key].trim()&&!/[\u0000-\u0008\uFFFD]/u.test(copy[key]),locale+":"+key);
  checked++;
 }
 if(locale!=="en")assert.notEqual(copy.chooseLanguage,english.chooseLanguage,locale+" untranslated language picker");
}
const previewLocales=Object.keys(core.packs).filter(code=>!existingLocale(code)&&!isDeferredLanguage(code));
const missingInScope=inScopeLanguageRegistry.filter(entry=>!existingLocale(entry.code)&&!Object.hasOwn(core.packs,entry.code));
assert.deepEqual(missingInScope,[], "Every in-scope non-legacy language requires a core draft");
assert.ok(previewLocales.length>=137, "Do not regress the authored preview coverage");
for(const entry of languageRegistry.filter(row=>row.group==="scheduled-indian"))assert.ok(Object.hasOwn(core.packs,entry.code),entry.code+" scheduled Indian draft missing");
assert.equal(checked,Object.keys(core.packs).length*16);
for(const locale of ["ta","bn","mr","te","gu","kn","ml","pa","as","or","ur","ar","he","fa","ja","zh-Hans","zh-Hant","kok","doi","sd","ks","cs","sk","hu","bg","da","fi","nb","nn","hr","sr","sl","et","lv","lt"]){
 assert.ok(Object.hasOwn(core.packs,locale),locale+" missing seed pack");
 assert.ok(core.packs[locale].disclaimer.length>20,locale+" missing disclaimer");
}
const zodiac=JSON.parse(fs.readFileSync("lib/localization/zodiac-language-packs.json","utf8"));
assert.equal(zodiac.reviewStatus,"DRAFT_NATIVE_REVIEW_REQUIRED");
assert.deepEqual(Object.keys(zodiac.packs).sort(),Object.keys(core.packs).sort());
assert.equal(new Set(zodiac.signs).size,12);
let zodiacNames=0;
for(const [locale,copy] of Object.entries(zodiac.packs)){
 assert.deepEqual(Object.keys(copy).sort(),[...zodiac.signs].sort(),locale);
 assert.equal(new Set(Object.values(copy)).size,12,locale+" duplicate zodiac names");
 for(const sign of zodiac.signs){assert.ok(typeof copy[sign]==="string"&&copy[sign].trim()&&!copy[sign].includes("\uFFFD"));zodiacNames++;}
}
assert.equal(zodiacNames,Object.keys(core.packs).length*12);
console.log(JSON.stringify({zodiacNames,result:"CORE_PACK_STRUCTURE_PASS",packs:Object.keys(core.packs).length,previewLocales:previewLocales.length,checkedStrings:checked,independentNativeReview:0}));
