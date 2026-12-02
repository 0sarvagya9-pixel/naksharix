// Export an exact, versioned corpus of authorized public authored UI strings.
 // No database access, user data, secrets, external provider calls, or activation.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import {captureAuthoritativeTables} from "./localization-authoritative-tables.mjs";
import { languageRegistry, inScopeLanguageRegistry, deferredLanguageCodes } from "../lib/global-languages.mjs";
const require=createRequire(import.meta.url);
const ts=require("typescript");
const hash=value=>crypto.createHash("sha256").update(value).digest("hex");
const argument=name=>{const i=process.argv.indexOf(name);return i<0?undefined:process.argv[i+1];};
const output=argument("--out");
if(!output)throw Error("Use --out PATH");
const core=JSON.parse(fs.readFileSync("lib/localization/core-language-packs.json","utf8"));
const sourceHashes={};
function read(file){const source=fs.readFileSync(file,"utf8");sourceHashes[file]=hash(source);return source;}
function sourceModule(file){
 const code=ts.transpileModule(read(file),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};
 // The two explicitly approved source modules have no runtime dependencies.
 new Function("module","exports","require",code)(mod,mod.exports,name=>{throw Error("Unexpected runtime import "+name);});
 return mod.exports;
}
const {dictionary}=sourceModule("lib/i18n.ts");
const {safeTranslation,hasSafeTranslationOverride}=sourceModule("lib/i18n-safe-overrides.ts");
const units=new Map();
const bySource=new Map();
const seedTranslations=Object.create(null);
function add(id,value,ref){
 if(typeof value!=="string"||!value.trim()||value.length>12000)return;
 const source=value.trim();
 if(units.has(id))throw Error("Duplicate corpus id "+id);
 units.set(id,{id,source,sourceSha256:hash(source),sourceRef:ref});
 if(!bySource.has(source))bySource.set(source,[]);
 bySource.get(source).push(id);
}
// The safe dictionary values replace unsafe/outdated legacy claim strings.
function addSeed(locale,id,value){
 const unit=units.get(id);
 if(!unit||typeof value!=="string"||!value.trim()||value.trim()===unit.source)return;
 seedTranslations[locale]??=Object.create(null);
 seedTranslations[locale][id]={sourceSha256:unit.sourceSha256,text:value.trim()};
}
for(const key of Object.keys(dictionary.en).sort()){
 const id="dictionary."+key;
 add(id,safeTranslation("en",key,dictionary.en[key]),"lib/i18n.ts#"+key);
 for(const locale of ["hi","hinglish"]){
  if(Object.hasOwn(dictionary[locale],key)||hasSafeTranslationOverride(locale,key)){
   addSeed(locale,id,safeTranslation(locale,key,dictionary[locale][key]??dictionary.en[key]));
  }
 }
}
const publicCopy=JSON.parse(read("lib/localization/public-copy.json"));
const curated=JSON.parse(read("lib/localization/public-copy-expansion.json"));
if(curated.status!=="DRAFT_NATIVE_REVIEW_REQUIRED")throw Error("Invalid curated draft status");
const publicSources=[...new Set(Object.values(publicCopy.packs).flatMap(copy=>Object.keys(copy)))].sort();
const knownPublicSources=new Set(publicSources);
for(const [locale,copy] of Object.entries(curated.packs)){
 if(!languageRegistry.some(entry=>entry.code===locale)||Object.keys(copy).some(key=>!knownPublicSources.has(key)))throw Error("Unknown curated public source: "+locale);
}
const authoredPublicPacks={...publicCopy.packs};
for(const [locale,copy] of Object.entries(curated.packs))authoredPublicPacks[locale]={...copy,...(publicCopy.packs[locale]??{})};
for(const source of publicSources){
 const id="public."+hash(source).slice(0,32);
 add(id,source,"lib/localization/public-copy.json");
 for(const [locale,copy] of Object.entries(authoredPublicPacks)){
  if(Object.hasOwn(copy,source))addSeed(locale,id,copy[source]);
 }
}
for(const key of core.keys)add("core."+key,core.packs.en[key],"lib/localization/core-language-packs.json#"+key);
read("lib/localization/core-language-packs.json");
const zodiac=JSON.parse(read("lib/localization/zodiac-language-packs.json"));
for(const sign of zodiac.signs)add("zodiac."+sign,zodiac.packs.en[sign],"lib/localization/zodiac-language-packs.json#"+sign);
const glossary=JSON.parse(read("lib/localization/vedic-terminology.json"));
for(const term of glossary.entries)add("glossary."+term.id,term.definition,"lib/localization/vedic-terminology.json#"+term.id);
// Exact checkout values, including placeholders, safety and availability notices.
const checkoutSource=read("lib/shop/checkout-copy.ts");
const checkoutBase=JSON.parse(checkoutSource.slice(checkoutSource.indexOf("export const checkoutCopy=")+"export const checkoutCopy=".length,checkoutSource.indexOf(" as const;")));
const previewStart=checkoutSource.indexOf("export const checkoutPreviewCopy=")+"export const checkoutPreviewCopy=".length;
const checkoutPreview=JSON.parse(checkoutSource.slice(previewStart,checkoutSource.indexOf(" as const satisfies",previewStart)));
for(const [key,source] of Object.entries(checkoutBase.en)){
 const id="checkout."+key;add(id,source,"lib/shop/checkout-copy.ts#"+key);
 for(const [locale,copy] of Object.entries({...checkoutBase,...checkoutPreview}))if(locale!=="en")addSeed(locale,id,copy[key]);
}
const authoritativeTables=captureAuthoritativeTables(read,add,addSeed);
const allowedPublicFiles=[
 "components/home/approved-gallery-home.tsx","components/home/editorial-home.tsx",
 "components/main-nav.tsx","components/footer.tsx","app/page.tsx",
 "app/about/page.tsx","app/learn/page.tsx","app/faq/page.tsx",
 "app/privacy-policy/page.tsx","app/terms-and-conditions/page.tsx","app/refund-policy/page.tsx",
 "app/reports/page.tsx","app/shop/page.tsx","app/horoscope/page.tsx","app/panchang/page.tsx",
 "lib/kundli-education.ts","lib/blog-content.ts",
 "app/kundli/page.tsx","components/kundli-form.tsx","components/reports-content.tsx",
 "components/shop-coming-soon-content.tsx","app/cart/page.tsx","components/shop/cart-page-client.tsx",
 "components/ask-ai-astro-widget.tsx","components/ai-astrologer-chat.tsx","app/free-calculators/page.tsx",
 "lib/reports/public-intake.ts","lib/reports/report-request-copy.ts","lib/reports/delivery-copy.ts",
 "lib/notifications/fulfilment-email-copy.ts","lib/auth/transactional-email-copy.ts",
 "lib/reports/editorial-pdf.ts","lib/pdf/kundli-renderer.ts","components/pdf/kundli-report-pdf.tsx","lib/manual-catalogue.ts","lib/reports/public-preview.ts"
];
const candidateFiles=[];
const zodiacNavigationLabels=new Map();
for(const file of allowedPublicFiles){
 if(!fs.existsSync(file))continue;
 const source=read(file),tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);
 if(tree.parseDiagnostics.length)throw Error("Source syntax error: "+file);
 let count=0;
 function candidate(node,value){
   const text=String(value).replace(/\s+/g," ").trim();
   if(!/[A-Za-z]{2}/.test(text)||text.length<3||text.length>12000)return;
   // Do not export code-like strings, URLs, identifiers or configuration.
   if(/^(?:https?:\/\/|\/|#|[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$)/.test(text)||/\b(?:process\.env|API_KEY|SECRET_KEY|PASSWORD)\b/.test(text))return;
   const position=tree.getLineAndCharacterOfPosition(node.getStart(tree));
   const id="authored."+hash(file+"\0"+node.getStart(tree)+"\0"+text).slice(0,32);
   add(id,text,file+":"+(position.line+1));count++;
   return id;
 }
 function visit(node){
   if(ts.isJsxText(node))candidate(node,node.text);
   if(ts.isCallExpression(node)&&node.expression.getText(tree)==="tx"&&node.arguments.length===1&&ts.isStringLiteral(node.arguments[0]))candidate(node,node.arguments[0].text);
   if(ts.isJsxAttribute(node)&&["alt","title","placeholder","aria-label","aria-description"].includes(node.name.getText(tree))&&node.initializer&&ts.isStringLiteral(node.initializer))candidate(node,node.initializer.text);
   if(ts.isPropertyAssignment(node)&&["title","label","heading","description","copy","subtitle","eyebrow","body","action","desc"].includes(node.name.getText(tree).replace(/["']/g,""))&&ts.isStringLiteral(node.initializer)){
     const id=candidate(node,node.initializer.text);
     if(id&&file==="components/main-nav.tsx"&&node.name.getText(tree)==="label"&&ts.isObjectLiteralExpression(node.parent)){
       const href=node.parent.properties.find(prop=>ts.isPropertyAssignment(prop)&&prop.name.getText(tree)==="href");
       if(href&&ts.isStringLiteral(href.initializer)){
         const sign=zodiac.signs.find(key=>href.initializer.text==="/horoscope/"+key&&zodiac.packs.en[key]===node.initializer.text);
         if(sign)zodiacNavigationLabels.set(id,sign);
       }
     }
   }
   ts.forEachChild(node,visit);
 }
 visit(tree);candidateFiles.push({file,count});
}
// Reuse a translation only when its exact English source and hash match.
for(const copy of Object.values(seedTranslations)){
 const exact=new Map();
 for(const [id,value] of Object.entries(copy)){
  const unit=units.get(id);
  if(!unit||id.startsWith("zodiac."))continue;
  const group=exact.get(unit.source)??new Map();
  group.set(value.text,value);exact.set(unit.source,group);
 }
 for(const [source,ids] of bySource){
  const group=exact.get(source);if(group?.size!==1)continue;
  const seed=group.values().next().value;
  for(const id of ids)if(!id.startsWith("zodiac.")&&!Object.hasOwn(copy,id))copy[id]=seed;
 }
}
// A sign's route and English label establish the intended sense (e.g. Cancer).
// Apply these only to that navigation link, after general source matching.
for(const [id,sign] of zodiacNavigationLabels){
 for(const [locale,copy] of Object.entries(zodiac.packs)){
  if(!seedTranslations[locale]?.[id])addSeed(locale,id,copy[sign]);
 }
}
const sorted=[...units.values()].sort((a,b)=>a.id.localeCompare(b.id));
const corpus={schemaVersion:1,scope:"public authored dictionary and explicitly selected public text candidates; not customer content or complete source coverage",
 sourceHashes,corpusSha256:hash(JSON.stringify(sorted)),units:sorted,candidateFiles,authoritativeTableUnits:authoritativeTables.length,
 seedTranslations,seedSha256:hash(JSON.stringify(seedTranslations)),
 targetLocales:inScopeLanguageRegistry.map(l=>l.code),deferredLocales:deferredLanguageCodes};
const coverage=inScopeLanguageRegistry.map(entry=>({locale:entry.code,coreDraftUnits:Object.hasOwn(core.packs,entry.code)?core.keys.length:0,
 totalPublicUnits:sorted.length,status:"REVIEW_REQUIRED"}));
fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true});
fs.writeFileSync(output,JSON.stringify({...corpus,coverage},null,2)+"\n");
console.log(JSON.stringify({units:sorted.length,coreKeys:core.keys.length,corePacks:Object.keys(core.packs).length,candidateFiles:candidateFiles.length,authoritativeTableUnits:authoritativeTables.length,corpusSha256:corpus.corpusSha256,registryLanguages:languageRegistry.length,targetLanguages:inScopeLanguageRegistry.length,deferred:deferredLanguageCodes}));
