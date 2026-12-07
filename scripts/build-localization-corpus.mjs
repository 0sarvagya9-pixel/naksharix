// Export an exact, versioned corpus of authorized public authored UI strings.
 // No database access, user data, secrets, external provider calls, or activation.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import {authoredSentence, captureBlogParagraphs, captureCustomerFunction, captureKundliGuide, captureEnglishKundliFaqSupplement, captureEnglishMatchingGuideQuestions, decodeJsxText, localeBranches, selectedLocale} from "./localization-authored-context.mjs";
import {collectRoyalSources} from "./royal-editions/source.mjs";
import {captureAuthoritativeTables} from "./localization-authoritative-tables.mjs";
import {captureSeoGrowthSources,captureNumerologyReadingSources} from "./localization-seo-source.mjs";
import {captureContinuationSources} from "./localization-continuation-source.mjs";
import {captureReviewedJsxSources} from "./localization-jsx-source.mjs";
import {captureCustomerSources} from "./localization-customer-source.mjs";
import {closeReviewedMixedContexts} from "./localization-mixed-context-closure.mjs";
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
// Keep legacy dictionary lookups compatible. The current report catalogue has
// replaced these two lookup keys in all three consumer editions.
const retiredPublicSources=new Map([
 ["Choose from 15 clearly priced personalized reports. Validate your birth details first, then pay securely through the single Razorpay checkout.","report.catalogue.subtitle"],
 ["All published reports show their exact one-time payable price before secure checkout.","report.catalogue.stepOneCopy"]
]);
for(const [locale,copy] of Object.entries(curated.packs)){
 if(!languageRegistry.some(entry=>entry.code===locale)||Object.keys(copy).some(key=>!knownPublicSources.has(key)))throw Error("Unknown curated public source: "+locale);
}
const authoredPublicPacks={...publicCopy.packs};
for(const [locale,copy] of Object.entries(curated.packs))authoredPublicPacks[locale]={...copy,...(publicCopy.packs[locale]??{})};
for(const source of publicSources){
 if(retiredPublicSources.has(source))continue;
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
 "lib/kundli-education.ts","lib/blog-content.ts","lib/growth-pages.ts",
 "app/kundli/page.tsx","components/kundli-form.tsx","components/reports-content.tsx",
 "components/shop-coming-soon-content.tsx","app/cart/page.tsx","components/shop/cart-page-client.tsx",
 "components/ask-ai-astro-widget.tsx","components/ai-astrologer-chat.tsx","app/free-calculators/page.tsx",
 "lib/reports/public-intake.ts","lib/reports/report-request-copy.ts","lib/reports/delivery-copy.ts",
 "lib/notifications/fulfilment-email-copy.ts","lib/auth/transactional-email-copy.ts",
 "lib/reports/editorial-pdf.ts","lib/pdf/kundli-renderer.ts","components/pdf/kundli-report-pdf.tsx","lib/manual-catalogue.ts","lib/reports/public-preview.ts"
];
const candidateFiles=[];
const extractionEvidence={editorialCounterparts:[],languageNames:[],localeContainers:[],sentenceContexts:[],unresolvedJsx:[],unusedCustomerFields:[],localeGuardBranches:[],supersededPublicKeys:[]};
const localeCodes=new Set(languageRegistry.map(entry=>entry.code));
for(const file of ["scripts/build-localization-corpus.mjs","scripts/localization-authored-context.mjs","scripts/localization-authoritative-tables.mjs","scripts/localization-seo-source.mjs"])read(file);
// Reuse the recorded unit when non-text markup moves its source byte offset.
const authoredIdBindings=JSON.parse(read("scripts/localization-authored-id-bindings.json"));
const zodiacNavigationLabels=new Map();
for(const file of allowedPublicFiles){
 if(!fs.existsSync(file))continue;
 const source=read(file),tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);
 if(tree.parseDiagnostics.length)throw Error("Source syntax error: "+file);
 let count=0;
 const consumed=new Set();
 function reference(node){return file+":"+(tree.getLineAndCharacterOfPosition(node.getStart(tree)).line+1);}
 function candidate(node,value){
   const text=String(value).replace(/\s+/g," ").trim();
   if(!/[A-Za-z]{2}/.test(text)||text.length<3||text.length>12000)return;
   // Do not export code-like strings, URLs, identifiers or configuration.
   if(/^(?:https?:\/\/|\/|#|[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$)/.test(text)||/\b(?:process\.env|API_KEY|SECRET_KEY|PASSWORD)\b/.test(text))return;
   const position=tree.getLineAndCharacterOfPosition(node.getStart(tree));
   const sourceRef=file+":"+(position.line+1);
   const binding=authoredIdBindings[sourceRef];
   const id=binding?.sourceSha256===hash(text)?binding.id:
     "authored."+hash(file+"\0"+node.getStart(tree)+"\0"+text).slice(0,32);
   add(id,text,sourceRef);count++;
   return id;
 }
 function visit(node){
   if(file==="lib/growth-pages.ts"){
     if(ts.isVariableDeclaration(node)&&node.name.getText(tree)==="matchingGuideQuestions"){
       count+=captureEnglishMatchingGuideQuestions(tree,node,add);
     }else ts.forEachChild(node,visit);
     return;
   }
   if(file==="lib/kundli-education.ts"&&ts.isVariableDeclaration(node)&&node.name.getText(tree)==="englishKundliGuideFaqSupplement"){
     count+=captureEnglishKundliFaqSupplement(tree,node,add);
     return;
   }
   if(file==="lib/blog-content.ts"&&ts.isVariableDeclaration(node)&&node.name.getText(tree)==="blogPosts")count+=captureBlogParagraphs(tree,node,add);
   if(ts.isFunctionDeclaration(node)){
     const added=captureCustomerFunction(tree,node,localeCodes,add,extractionEvidence);
     if(added!==undefined){count+=added;return;}
   }
   if(ts.isIfStatement(node)||ts.isConditionalExpression(node)){
     const locale=selectedLocale(ts.isIfStatement(node)?node.expression:node.condition,localeCodes);
     if(locale&&locale!=="en"){
       extractionEvidence.localeGuardBranches.push({sourceRef:reference(node),locale});
       const alternative=ts.isIfStatement(node)?node.elseStatement:node.whenFalse;
       if(alternative)visit(alternative);
       return;
     }
   }
   const branches=localeBranches(node,localeCodes);
   if(branches){
     extractionEvidence.localeContainers.push({sourceRef:reference(node),locales:[...branches]});
     let owner=node.parent;
     while(ts.isAsExpression(owner)||ts.isSatisfiesExpression(owner)||ts.isParenthesizedExpression(owner))owner=owner.parent;
     if(file==="lib/kundli-education.ts"&&ts.isVariableDeclaration(owner)&&owner.name.getText(tree)==="kundliEducation"){
       const before=units.size;
       captureKundliGuide(tree,node,branches,add,addSeed,extractionEvidence);
       count+=units.size-before;
       return;
     }
     // The complete registered tables have already been captured above. The generic
     // visitor may inspect the English and metadata branches, never translated siblings.
     for(const prop of node.properties){
       if(!ts.isPropertyAssignment(prop)||prop.name.text==="en"||!branches.has(prop.name.text))visit(prop);
     }
     return;
   }
   if(consumed.has(node))return;
   const sentence=authoredSentence(node);
   if(sentence){
     const id=candidate(node,sentence.text);
     if(id){
       const fragments=[];
       for(const part of sentence.consumed){
         consumed.add(part);
         const source=ts.isCallExpression(part)?part.arguments[0].text:ts.isJsxText(part)?decodeJsxText(part.text):undefined;
         if(source?.trim())fragments.push(source.replace(/\s+/g," ").trim());
       }
       extractionEvidence.sentenceContexts.push({id,sourceRef:reference(node),expressions:sentence.expressions,links:sentence.links,fragments});
     }
   }else if(ts.isJsxElement(node)&&["p","li","dd","dt"].includes(node.openingElement.tagName.getText(tree))&&node.children.some(child=>ts.isJsxText(child)&&/\p{L}/u.test(child.text))&&node.children.some(child=>ts.isJsxExpression(child)||ts.isJsxElement(child))){
     extractionEvidence.unresolvedJsx.push({sourceRef:reference(node),reason:"Mixed JSX requires branch or component context; constituent source literals are retained."});
   }
   if(ts.isJsxText(node))candidate(node,decodeJsxText(node.text));
   if(ts.isCallExpression(node)&&node.expression.getText(tree)==="tx"&&node.arguments.length===1&&ts.isStringLiteral(node.arguments[0]))candidate(node,node.arguments[0].text);
   if(ts.isJsxAttribute(node)&&["alt","title","placeholder","aria-label","aria-description"].includes(node.name.getText(tree))&&node.initializer&&ts.isStringLiteral(node.initializer))candidate(node,decodeJsxText(node.initializer.text));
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
// The matching supplement keeps its historical IDs. Collect the other actual
// growth-page consumers once, including their complete FAQ answers and metadata.
extractionEvidence.seoGrowthSources=captureSeoGrowthSources(read,add);
extractionEvidence.numerologyReadingSources=captureNumerologyReadingSources(read,add);
// Bind staged Royal IDs to source records consumed by the existing translation jobs.
// Prefer the same authored text in the same module. Case-sensitive terms and
// parameterized expressions retain their separate interpretation context.
const royal=collectRoyalSources();
for(const [file,module] of royal.modules)sourceHashes[file]=hash(module.code);
const royalBindings={};
const royalByContent=new Map();
for(const item of royal.manifest.units){
 const value=item.text.trim(),fixed=item.slots.length===0;
 const candidates=fixed?(bySource.get(value)??[]).filter(id=>!id.startsWith("royal.")&&units.get(id).sourceRef.split(/[#:\s]/)[0]===item.file):[];
 const equivalent=candidates.length===1?candidates[0]:undefined;
 const identity=[item.file,item.kind,item.sourceHash].join(":");
 const matching=equivalent??royalByContent.get(identity);
 const id=matching??(fixed?item.id:item.id+"."+item.sourceHash.slice(0,16));
 if(!matching)add(id,value,item.file+"#"+item.id);
 const record=units.get(id);
 if(!record||record.source!==value)throw Error("Royal translation unit not bound: "+item.id);
 royalByContent.set(identity,id);
 royalBindings[item.id]={id,sourceSha256:record.sourceSha256,royalSourceHash:item.sourceHash};
 for(const [locale,text] of Object.entries(item.authored)){
  // Preserve previously seeded text for the same existing application source.
  if(!seedTranslations[locale]?.[id])addSeed(locale,id,text);
 }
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
for(const [source,id] of retiredPublicSources){
 const replacement=units.get(id);
 if(!replacement||source===replacement.source||bySource.has(source))throw Error("Invalid superseded report lookup: "+id);
 extractionEvidence.supersededPublicKeys.push({source,previousId:"public."+hash(source).slice(0,32),replacementId:id,replacementSha256:replacement.sourceSha256});
}
for(const row of extractionEvidence.editorialCounterparts)row.sourceSha256=units.get(row.id).sourceSha256;
for(const row of extractionEvidence.sentenceContexts){
 row.sourceSha256=units.get(row.id).sourceSha256;
 // Fragment keys can also be independent runtime public-copy entries. Retain them
 // and expose the enclosing sentence rather than treating either as full coverage.
 row.retainedFragmentIds=[...new Set(row.fragments.flatMap(source=>bySource.get(source)??[]))].filter(id=>id!==row.id);
}
// Append new authored containers after the existing exact-text seed propagation.
// Their contextual alternatives cannot replace/remove previously selected seeds.
read("scripts/localization-continuation-source.mjs");
extractionEvidence.continuationSources=captureContinuationSources(read,add,addSeed);
read("scripts/localization-jsx-source.mjs");
extractionEvidence.reviewedJsxSources=captureReviewedJsxSources(read,add);
read("scripts/localization-static-source.mjs");
read("scripts/localization-customer-source.mjs");
read("scripts/localization-result-source.mjs");
extractionEvidence.customerSources=captureCustomerSources(read,add,addSeed);
read("scripts/localization-mixed-context-closure.mjs");
extractionEvidence.resolvedMixedJsxContexts=closeReviewedMixedContexts(read,add,units,extractionEvidence);
const sorted=[...units.values()].sort((a,b)=>a.id.localeCompare(b.id));
const corpus={schemaVersion:1,scope:"public authored dictionary and explicitly selected public text candidates; not customer content or complete source coverage",
 sourceHashes,royalEditorial:{fingerprint:royal.manifest.fingerprint,bindings:royalBindings},extractionEvidence,extractionEvidenceSha256:hash(JSON.stringify(extractionEvidence)),corpusSha256:hash(JSON.stringify(sorted)),units:sorted,candidateFiles,authoritativeTableUnits:authoritativeTables.length,
 seedTranslations,seedSha256:hash(JSON.stringify(seedTranslations)),
 targetLocales:inScopeLanguageRegistry.map(l=>l.code),deferredLocales:deferredLanguageCodes};
const coverage=inScopeLanguageRegistry.map(entry=>({locale:entry.code,coreDraftUnits:Object.hasOwn(core.packs,entry.code)?core.keys.length:0,
 totalPublicUnits:sorted.length,status:"REVIEW_REQUIRED"}));
fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true});
fs.writeFileSync(output,JSON.stringify({...corpus,coverage},null,2)+"\n");
console.log(JSON.stringify({units:sorted.length,coreKeys:core.keys.length,corePacks:Object.keys(core.packs).length,candidateFiles:candidateFiles.length,authoritativeTableUnits:authoritativeTables.length,corpusSha256:corpus.corpusSha256,registryLanguages:languageRegistry.length,targetLanguages:inScopeLanguageRegistry.length,deferred:deferredLanguageCodes}));
