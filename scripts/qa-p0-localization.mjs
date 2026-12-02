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
 for(const id of ["pdf.kundliServer.title","pdf.kundliClient.watermark","ai.chatStatus.unavailable","ai.membership.creditTerms","ai.widget.processing","report.request.guardianPermission","report.delivery.reconciliation","report.correction.title","email.auth.otpExpiry","email.auth.resetIntro","email.fulfilment.privacy","email.shop.DISPATCHED"]){assert.ok(ids.has(id),id);checks++;}
 assert.ok(c.units.find(x=>x.id==="email.auth.otpExpiry").source.includes("{minutes}"));checks++;
 assert.ok(c.units.find(x=>x.id==="email.auth.greeting").source.includes("{name}"));checks++;
 assert.equal(c.units.length,ids.size);checks++;
 assert.ok(c.authoritativeTableUnits>=300);checks++;
 console.log(JSON.stringify({result:"P0_LOCALIZATION_SOURCE_AND_RUNTIME_PASS",assertions:checks,sourceUnits:c.units.length,authoritativeTableUnits:c.authoritativeTableUnits,widgetLocales:Object.keys(data.packs).length,releaseAuthorized:false}));
}finally{fs.rmSync(dir,{recursive:true,force:true});}
