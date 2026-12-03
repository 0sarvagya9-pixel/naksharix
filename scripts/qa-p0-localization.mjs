import {authoredSentence, decodeJsxText, localeBranches} from "./localization-authored-context.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {createRequire} from "node:module";
import {execFileSync} from "node:child_process";
const require=createRequire(import.meta.url),ts=require("typescript");
const data=JSON.parse(fs.readFileSync("lib/localization/ai-widget-drafts.json","utf8"));
const load=(file,deps={})=>{const mod={exports:{}};const js=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;new Function("module","exports","require",js)(mod,mod.exports,k=>{if(Object.hasOwn(deps,k))return deps[k];throw Error("Unexpected dependency "+k)});return mod.exports;};
const {resolveAiWidgetDraft}=load("lib/ai/widget-preview-copy.ts",{"@/lib/localization/ai-widget-drafts.json":data});
const {aiChatNoticeText,aiChatFailure}=load("lib/ai/chat-customer-copy.ts");
let checks=0;
const topics=data.source.topics.map(t=>({names:[t.name],prompts:[t.prompt]}));
for(const [locale,p] of Object.entries(data.packs)){
 const actual=resolveAiWidgetDraft(data.source.labels,topics,locale,true);
 assert.deepEqual(actual,p);checks++;
 assert.equal(resolveAiWidgetDraft(data.source.labels,topics,locale,false),undefined);checks++;
 assert.equal(resolveAiWidgetDraft({...data.source.labels,send:"changed source"},topics,locale,true),undefined);checks++;
 for(const status of [422,429,503,0]){
  const free=aiChatFailure(status,false),paid=aiChatFailure(status,true);
  assert.notEqual(aiChatNoticeText(free,"en",locale,true),aiChatNoticeText(free,"en"));checks++;
  assert.equal(aiChatNoticeText(paid,"en",locale,true),aiChatNoticeText(paid,"en"));checks++;
  assert.equal(aiChatNoticeText(free,"en",locale,false),aiChatNoticeText(free,"en"));checks++;
 }
}
assert.equal(resolveAiWidgetDraft(data.source.labels,topics,"tcy",true),undefined);checks++;
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"nx-p0-corpus-"));
try{
 const out=path.join(dir,"corpus.json");
 execFileSync(process.execPath,["scripts/build-localization-corpus.mjs","--out",out],{stdio:"inherit"});
 const c=JSON.parse(fs.readFileSync(out,"utf8")),ids=new Set(c.units.map(x=>x.id));
 assert.equal(c.targetLocales.length,140);checks++;
 const byId=new Map(c.units.map(unit=>[unit.id,unit]));
 const evidence=c.extractionEvidence;
 assert.equal(decodeJsxText("Moon&apos;s &#x1f314; &amp;lt; &#160;"),"Moon's 🌔 &lt; \u00a0");checks++;
 assert.ok(!c.units.some(unit=>["✧ &nbsp;","&nbsp; ✧","Español","Français","आपका AI ज्योतिष मार्गदर्शक"].includes(unit.source)&&unit.id.startsWith("authored.")));checks++;
 assert.ok(!c.units.some(unit=>unit.sourceRef.startsWith("lib/kundli-education.ts:")||unit.source.includes("Moon&apos;s traditional lunar mansion")));checks++;
 for(const code of ["hi","mr","bn","es","fr"]){
  const rows=evidence.editorialCounterparts.filter(row=>row.locale===code&&row.id.startsWith("guide.kundli."));
  assert.equal(rows.length,19);checks++;
  for(const row of rows){
   assert.equal(row.sourceSha256,byId.get(row.id).sourceSha256);checks++;
   if(row.use==="action-seed")assert.equal(c.seedTranslations[code][row.id].text,row.text);
   else assert.equal(c.seedTranslations[code]?.[row.id],undefined);
   checks++;
  }
 }
 assert.equal(evidence.languageNames.find(row=>row.locale==="es").autonym,"Español");checks++;
 assert.ok(byId.get("guide.kundli.title").source.startsWith("What Is a Kundli?"));checks++;
 assert.equal(byId.get("guide.kundli.title").source,byId.get("guide.kundli.heading").source);checks++;
 assert.ok(!c.units.some(unit=>unit.id.startsWith("authored.")&&["AI मार्गदर्शन","Naksharix AI ज्योतिषी","AI margdarshan"].includes(unit.source)));checks++;
 assert.ok(byId.get("chat.customer.safety").source.includes("medical"));checks++;
 assert.ok(evidence.editorialCounterparts.some(row=>row.id==="chat.customer.safety"&&row.locale==="hi"));checks++;
 assert.ok(byId.has("report.catalogue.subtitle"));checks++;
 const guideSections=c.units.filter(unit=>unit.id.startsWith("guide.kundli.sections."));assert.equal(guideSections.length,6);checks++;
 const article=load("lib/blog-content.ts");
 for(const post of article.blogPosts)for(const [index,section] of post.sections.entries())for(const [j,paragraph] of section.paragraphs.entries()){
  assert.equal(byId.get(`blog.${post.slug}.sections.${index}.paragraphs.${j}`).source,paragraph);checks++;
 }
 for(const id of ["report.intake.basic.0","report.intake.partner.1"]){assert.ok(c.seedTranslations.hi[id].text);checks++;}
 for(const key of ["library","convention","mappings","checklist","registry","meaning.1","meaning.9"]){
  const id="package.document."+key;
  for(const code of ["hi","hinglish","bn","mr","fr","es"]){
   const row=c.seedTranslations[code][id];
   if(code==="hinglish"&&key==="library"){ assert.equal(row,undefined);checks++;continue; }
   assert.equal(row?.sourceSha256,byId.get(id).sourceSha256);checks++;
  }
 }
 for(const key of ["title","body.0","body.1","exercise","answer"]){
  const id="package.workbook.marriage.4."+key;
  assert.equal(c.seedTranslations.hi[id].sourceSha256,byId.get(id).sourceSha256);checks++;
 }
 for(const phrase of ["Two methods for each spelling","Your Guna Milan score","Your current Sade Sati phase","house {firstHouseFromMoon}","Tara count from Person 1 to Person 2 is {forward}"]){
  const row=c.units.find(unit=>/^report\.(?:dateName|calculation)\./.test(unit.id)&&unit.source.includes(phrase));
  assert.ok(row,phrase);
  const markers=value=>(value.match(/\{\w+\}/g)??[]).sort();
  assert.deepEqual(markers(c.seedTranslations.hi[row.id].text),markers(row.source));checks++;
 }
 const joined=evidence.sentenceContexts.map(row=>({...row,source:byId.get(row.id).source}));
 const panchang=joined.find(row=>row.source.includes("{cityLabel}"));assert.deepEqual(panchang.expressions,{cityLabel:"city.label",selectedDate:"selectedDate",resolvedOffset:"resolvedOffset"});checks++;
 assert.ok(joined.some(row=>row.source.includes("Tithi is the lunar day and Vaar is the weekday.")&&row.source.includes("describes the Moon's traditional lunar mansion")));checks++;
 assert.ok(joined.some(row=>row.source.includes("Before choosing a personalized horoscope report, {link1Start}read how birth details")&&row.source.endsWith("{link1End}.")&&row.links[0].href==="/blog/personalized-astrology-report-delivery-guide"));checks++;
 const ast=code=>ts.createSourceFile("test.tsx",code,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX).statements[0].expression;
 assert.equal(authoredSentence(ast("<p>Starts <strong>{arbitrary()}</strong> here.</p>")),undefined);checks++;
 const lang=new Set(["en","fr","hi"]);
 assert.equal(localeBranches(ast('({en:"yes",option:"no"})').expression,lang),undefined);checks++;
 assert.deepEqual([...localeBranches(ast('({label:"test",en:"Welcome",fr:"Bienvenue"})').expression,lang)],["en","fr"]);checks++;

 for(const id of ["pdf.kundliServer.title","pdf.kundliClient.watermark","ai.chatStatus.unavailable","ai.membership.creditTerms","ai.widget.processing","report.request.guardianPermission","report.delivery.reconciliation","report.correction.title","email.auth.otpExpiry","email.auth.resetIntro","email.fulfilment.privacy","email.shop.DISPATCHED"]){assert.ok(ids.has(id),id);checks++;}
 assert.ok(c.units.find(x=>x.id==="email.auth.otpExpiry").source.includes("{minutes}"));checks++;
 assert.ok(c.units.find(x=>x.id==="email.auth.greeting").source.includes("{name}"));checks++;
 assert.equal(c.units.length,ids.size);checks++;
 assert.ok(c.authoritativeTableUnits>=300);checks++;
 console.log(JSON.stringify({result:"P0_LOCALIZATION_SOURCE_AND_RUNTIME_PASS",assertions:checks,sourceUnits:c.units.length,authoritativeTableUnits:c.authoritativeTableUnits,widgetLocales:Object.keys(data.packs).length,releaseAuthorized:false}));
}finally{fs.rmSync(dir,{recursive:true,force:true});}
