import assert from "node:assert/strict";
import fs from "node:fs";
import { languageRegistry, existingLocale } from "../lib/global-languages.mjs";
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
const previewLocales=Object.keys(core.packs).filter(code=>!existingLocale(code));
assert.equal(previewLocales.length,41);
assert.equal(checked,688);
for(const locale of ["ta","bn","mr","te","gu","kn","ml","pa","as","or","ur","ar","he","fa","ja","zh-Hans","zh-Hant"]){
 assert.ok(Object.hasOwn(core.packs,locale),locale+" missing seed pack");
 assert.ok(core.packs[locale].disclaimer.length>20,locale+" missing disclaimer");
}
console.log(JSON.stringify({result:"CORE_PACK_STRUCTURE_PASS",packs:Object.keys(core.packs).length,previewLocales:previewLocales.length,checkedStrings:checked,independentNativeReview:0}));
