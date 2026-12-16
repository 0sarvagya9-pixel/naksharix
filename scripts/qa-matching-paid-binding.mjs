import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {sourceLoader} from "./qa-browser-module-loader.mjs";

process.env.NODE_ENV="test";
process.env.ASTROLOGY_PROVIDER="own_engine";
process.env.B2B_INTEGRATION_ENABLED="false";
process.env.B2B_WHITE_LABEL_ENABLED="false";
globalThis.fetch=async()=>{throw Error("MATCHING_PAID_BINDING_NETWORK_FORBIDDEN");};

const baseline="38464f97456db526454a4d80cce711d2c464d83d";
const baselineFiles=["lib/matching/kundli-matching.ts","lib/reports/automatic-report-content.ts","lib/report-hash.ts"];
const previous=sourceLoader({"server-only":{}},{baseline,baselineFiles});
const current=sourceLoader({"server-only":{}});
const fixtureFile="tests/fixtures/r31-unbranded-defaults-v2.json";
const fixtureBytes=fs.readFileSync(fixtureFile);
assert.deepEqual(fixtureBytes,execFileSync("git",["show",baseline+":"+fixtureFile]),"Original complete-report fixture changed");
const recorded=new Map(JSON.parse(fixtureBytes).rows.map(row=>[row.key,row.shape]));
const source="lib/business-integrations/white-label/fixtures.ts";
const quality="lib/reports/report-quality.ts";
const results=[];
let tamperingRefused=0;
for(const language of ["en","hi","hinglish"]){
 const before=await previous(path.resolve(source)).r31FictionalReport("couple-kundli",language);
 const after=await current(path.resolve(source)).r31FictionalReport("couple-kundli",language);
 assert.deepEqual(after.content,before.content,"Complete paid content changed: "+language);
 assert.equal(after.expectedInputHash,before.expectedInputHash);
 const request={requestId:"r31-origin-couple-kundli-"+language,templateId:"couple-kundli",
   customerName:after.customerName,language,expectedInputHash:after.expectedInputHash};
 const verify=current(path.resolve(quality)).verifyReportContent;
 const receipt=verify(after.content,request);
 assert.equal(receipt,previous(path.resolve(quality)).verifyReportContent(before.content,request));
 assert.equal(receipt,recorded.get("couple-kundli/"+language).receipt,"Original Royal QC receipt changed: "+language);
 for(const mutate of [
  content=>{content.sections.find(section=>section.key==="guna").data.totalScore+=1;},
  content=>{content.sections.find(section=>section.key==="guna").data.available=false;}
 ]){
  const changed=structuredClone(after.content);mutate(changed);
  assert.throws(()=>verify(changed,request),/REPORT_QC_CONTENT_CHANGED/);
  tamperingRefused++;
 }
 results.push({language,contentUnchanged:true,inputHashUnchanged:true,originalReceiptPreserved:true});
}
assert.equal(results.length,3);
assert.equal(tamperingRefused,6);
console.log("MATCHING_PAID_BINDING_PRESERVATION_PASS "+JSON.stringify({
 baseline,compared:results.length,passed:results.length,tamperingRefused,
 producerSha256:createHash("sha256").update(fs.readFileSync("lib/reports/automatic-report-content.ts")).digest("hex"),
 originalFixtureSha256:createHash("sha256").update(fixtureBytes).digest("hex"),results,
 scope:"Actual complete paid content and original QC receipts in three languages. Incomplete-input refusal is separately exercised by qa-matching-availability; no PDF baseline or QC verifier is relaxed."
}));
