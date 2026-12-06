import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {createRequire} from "node:module";
import * as registry from "../lib/global-languages.mjs";
const require=createRequire(import.meta.url),ts=require("typescript");
function load(file,dependencies={}){
 const mod={exports:{}};
 const compiled=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 new Function("module","exports","require",compiled)(mod,mod.exports,name=>{
  if(Object.hasOwn(dependencies,name))return dependencies[name];
  throw Error("Unexpected dependency "+name+" in "+file);
 });
 return mod.exports;
}
const i18n=load("lib/i18n.ts"),safe=load("lib/i18n-safe-overrides.ts");
const core=JSON.parse(fs.readFileSync("lib/localization/core-language-packs.json","utf8"));
const publicCopy=JSON.parse(fs.readFileSync("lib/localization/public-copy.json","utf8"));
const curated=JSON.parse(fs.readFileSync("lib/localization/public-copy-expansion.json","utf8"));
const reviewed=JSON.parse(fs.readFileSync("lib/localization/public-copy-reviewed.json","utf8"));
const {buildPreviewUiDictionary}=load("lib/preview-ui-dictionary.ts",{
 "server-only":{},"@/lib/i18n":i18n,"@/lib/i18n-safe-overrides":safe,"@/lib/global-languages.mjs":registry,
 "@/lib/localization/core-language-packs.json":core,"@/lib/localization/public-copy.json":publicCopy,
 "@/lib/localization/public-copy-expansion.json":curated,"@/lib/localization/public-copy-reviewed.json":reviewed,
 "@/lib/localization/reviewed-dictionary.json":JSON.parse(fs.readFileSync("lib/localization/reviewed-dictionary.json","utf8"))
});
const React=require("react"), {renderToStaticMarkup}=require("react-dom/server");
const {LanguageProvider,useLanguage,resolveUiTranslation}=load("components/language-provider.tsx",{
 react:React,"react/jsx-runtime":require("react/jsx-runtime"),"next/navigation":{useRouter:()=>({})},"@/lib/security/csrf":{},
 "@/lib/i18n":i18n,"@/lib/i18n-safe-overrides":safe
});
let cases=0,localized=0;
const scoped=registry.inScopeLanguageRegistry.filter(row=>!registry.existingLocale(row.code));
assert.equal(scoped.length,137);
for(const row of scoped){
 const p={code:row.code,copy:core.packs[row.code],direction:row.direction};
 const result=buildPreviewUiDictionary(p,true);
 assert.ok(Object.keys(result).length>=9,row.code+" missing core dictionary matches");
 const reviewedKeys=JSON.parse(fs.readFileSync("lib/localization/reviewed-dictionary.json","utf8"));
 const keyPack=reviewedKeys.status==="REVIEW_RECEIPTS_VERIFIED_PREVIEW_ONLY"&&reviewedKeys.releaseAuthorized===false?reviewedKeys.packs[row.code]??{}:{};
 const expected={...Object.fromEntries(core.keys.map(k=>[core.packs.en[k],p.copy[k]])),...(curated.packs[row.code]??{}),...(publicCopy.packs[row.code]??{}),...(reviewed.status==="REVIEW_RECEIPTS_VERIFIED_PREVIEW_ONLY"&&reviewed.releaseAuthorized===false?reviewed.packs[row.code]??{}:{})};
 for(const [key,value] of Object.entries(result)){
  const source=safe.safeTranslation("en",key,i18n.dictionary.en[key]);
  assert.equal(value,keyPack[key]?.source===source.trim()?keyPack[key].text:expected[source],row.code+":"+key);
  assert.equal(resolveUiTranslation("en",key,undefined,true,p,result),value);
  assert.equal(resolveUiTranslation("hi",key,"en",true,p,result),source);
  assert.equal(resolveUiTranslation("hi",key,undefined,false,p,result),safe.safeTranslation("hi",key,i18n.t("hi",key)));
  cases+=4;localized++;
 }
 assert.deepEqual(buildPreviewUiDictionary(p,false),{});
 assert.equal(resolveUiTranslation("en","__proto__",undefined,true,p,result),safe.safeTranslation("en","__proto__",i18n.t("en","__proto__")));
 cases+=2;
}
for(const code of registry.deferredLanguageCodes){assert.deepEqual(buildPreviewUiDictionary({code,copy:core.packs.en},true),{});cases++;}
assert.deepEqual(buildPreviewUiDictionary(undefined,true),{});cases++;
const de=buildPreviewUiDictionary({code:"de",copy:core.packs.de},true);
assert.equal(de.birthPlace,"Geburtsort");assert.equal(de.navHome,"Startseite");cases+=2;
const privatePreview=load("lib/localization/private-preview.ts",{"server-only":{},"node:fs":fs,"node:path":path});
const {getCoreLanguagePreview}=load("lib/localization/preview.ts",{
 "server-only":{},"./private-preview":privatePreview,"./core-language-packs.json":core,
 "./zodiac-language-packs.json":JSON.parse(fs.readFileSync("lib/localization/zodiac-language-packs.json","utf8")),
 "./priority-editorial.json":JSON.parse(fs.readFileSync("lib/localization/priority-editorial.json","utf8")),
 "@/lib/global-languages.mjs":registry,"./preview-availability":{}
});
for(const [code,key,text] of [["anp","navHome","मुख्य पृष्ठ"],["bgc","navHome","प्रधान पन्ना"],["kfy","thursday","बीपे"]]){
 const preview=getCoreLanguagePreview(code);
 const words=buildPreviewUiDictionary(preview,true);
 assert.equal(resolveUiTranslation("en",key,undefined,true,preview,words),text);
 assert.deepEqual(buildPreviewUiDictionary(preview,false),{});
 cases+=2;
}
const {createPublicCopy}=load("lib/localization/public-copy.ts",{
 "server-only":{},"@/lib/localization/public-copy-formatter":load("lib/localization/public-copy-formatter.ts"),
 "@/lib/localization/public-copy.json":publicCopy,"@/lib/localization/public-copy-expansion.json":curated,
 "@/lib/localization/public-copy-reviewed.json":reviewed
});
function validationContext(locale, preview, enabled) {
 const previewRequiredMessage=preview && createPublicCopy(locale,preview,true).tx(i18n.requiredMessages.en);
 let result;
 function ReadValidationContext() {
  const {requiredMessage,apiLocale}=useLanguage();
  result={requiredMessage,apiLocale};
  return null;
 }
 renderToStaticMarkup(React.createElement(LanguageProvider,{initialLocale:locale,previewEnabled:enabled,preview,previewRequiredMessage},React.createElement(ReadValidationContext)));
 return result;
}
for(const locale of i18n.locales){
 const bengali=getCoreLanguagePreview("bn");
 assert.deepEqual(validationContext(locale,bengali,true),{requiredMessage:"এই ঘরটি আবশ্যক",apiLocale:locale});
 for(const [preview,enabled] of [[bengali,false],[undefined,true],[getCoreLanguagePreview("kfy"),true]]){
  assert.deepEqual(validationContext(locale,preview,enabled),{requiredMessage:i18n.requiredMessages[locale],apiLocale:locale});
 }
 cases+=4;
}
const privateDir=fs.mkdtempSync(path.join(os.tmpdir(),"nx-private-display-test-"));
const variables=["NODE_ENV","VERCEL","VERCEL_ENV","NAKSHARIX_PRIVATE_LOCALIZATION_PREVIEW_DIR","NAKSHARIX_PRIVATE_LOCALIZATION_CORPUS_SHA256"];
const original=variables.map(key=>process.env[key]);
try{
 const corpus="0".repeat(64);
 Object.assign(process.env,{NODE_ENV:"development",NAKSHARIX_PRIVATE_LOCALIZATION_PREVIEW_DIR:privateDir,NAKSHARIX_PRIVATE_LOCALIZATION_CORPUS_SHA256:corpus});
 delete process.env.VERCEL;delete process.env.VERCEL_ENV;
 const chat=load("lib/ai/chat-customer-copy.ts",{});
 const chatSource=chat.aiChatCustomerCopy("en");
 const fixture={schemaVersion:1,locale:"de",corpusSha256:corpus,releaseAuthorized:false,status:"LOCAL_UNREVIEWED_DISPLAY",
  entries:{"dictionary.aboutIntro":[safe.safeTranslation("en","aboutIntro",i18n.dictionary.en.aboutIntro).trim(),"Ein klar gekennzeichneter Testtext."],
           "dictionary.navHome":["Home","Veralteter Testtext."],"public.0123":["Example only","Nur ein Beispiel"],
           "ai.chatStatus.consentNeeded":[chatSource.consentNeeded,"Nur ein Test für Einwilligung."],
           "ai.chatStatus.limited":[chatSource.limited,"Nur ein Test für das Limit."],
           "ai.chatStatus.unavailable":["Retired source","Veralteter Testtext."]}};
 fs.writeFileSync(path.join(privateDir,"de.json"),JSON.stringify(fixture));
 const requiredSource=i18n.requiredMessages.en;
 const bulgarian={...fixture,locale:"bg",entries:{"public.6876f12ea673f6b1e07fadbe778bd5fa":[requiredSource,"Това поле е задължително"]}};
 fs.writeFileSync(path.join(privateDir,"bg.json"),JSON.stringify(bulgarian));
 const bg=getCoreLanguagePreview("bg");
 assert.deepEqual(validationContext("hi",bg,true),{requiredMessage:"Това поле е задължително",apiLocale:"hi"});
 assert.deepEqual(validationContext("hi",bg,false),{requiredMessage:i18n.requiredMessages.hi,apiLocale:"hi"});
 const stale={...bg,privatePublic:{[requiredSource+"."]:"Това поле е задължително"}};
 assert.deepEqual(validationContext("hi",stale,true),{requiredMessage:i18n.requiredMessages.hi,apiLocale:"hi"});
 cases+=3;
 const preview=getCoreLanguagePreview("de");
 const regional=preview.privateChatNotices;
 const free=chat.aiChatFailure(429,false),paid=chat.aiChatFailure(429,true);
 assert.deepEqual(chat.aiChatConsentStatus(false,false,"hi","de",true,regional),{text:"Nur ein Test für Einwilligung.",lang:"de"});
 assert.deepEqual(chat.aiChatNoticeMessage(free,"hi","de",true,regional),{text:"Nur ein Test für das Limit.",lang:"de"});
 assert.equal(chat.aiChatNoticeMessage(paid,"hi","de",true,regional).text,chat.aiChatNoticeText(paid,"hi"));
 assert.equal(chat.aiChatConsentStatus(false,true,"hi","de",true,regional).lang,"hi");
 assert.equal(chat.aiChatNoticeMessage(free,"hi","de",false,regional).lang,"hi");
 assert.equal(chat.aiChatNoticeMessage(chat.aiChatFailure(503,false),"hi","de",true,regional).lang,"hi");
 cases+=6;
 assert.equal(preview.privatePublic["Example only"],"Nur ein Beispiel");
 assert.equal(buildPreviewUiDictionary(preview,true).aboutIntro,"Ein klar gekennzeichneter Testtext.");
 assert.equal(buildPreviewUiDictionary(preview,true).navHome,"Startseite");
 assert.equal(privatePreview.privatePreviewRows("../de"),undefined);
 process.env.NAKSHARIX_PRIVATE_LOCALIZATION_CORPUS_SHA256="1".repeat(64);
 assert.equal(privatePreview.privatePreviewRows("de"),undefined);
 process.env.NAKSHARIX_PRIVATE_LOCALIZATION_CORPUS_SHA256=corpus;
 process.env.VERCEL="1";assert.equal(privatePreview.privatePreviewRows("de"),undefined);delete process.env.VERCEL;
 process.env.NODE_ENV="production";assert.equal(privatePreview.privatePreviewRows("de"),undefined);
 cases+=7;
}finally{
 variables.forEach((key,i)=>{if(original[i]===undefined)delete process.env[key];else process.env[key]=original[i];});
 fs.rmSync(privateDir,{force:true,recursive:true});
}
console.log(JSON.stringify({result:"PREVIEW_UI_DICTIONARY_PASS",locales:scoped.length,exactMatchedDictionaryEntries:localized,assertions:cases,releaseAuthorized:false}));
