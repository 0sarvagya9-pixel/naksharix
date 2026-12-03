import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync, readdirSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {sourceLoader} from "./qa-browser-module-loader.mjs";

const corpusDirectory = process.env.NAKSHARIX_PRIVATE_LOCALIZATION_PREVIEW_DIR;
const corpusHash = process.env.NAKSHARIX_PRIVATE_LOCALIZATION_CORPUS_SHA256;
assert.equal(Boolean(corpusDirectory),Boolean(corpusHash),"Select a directory and its corpus SHA together");
const root = mkdtempSync(path.join(tmpdir(),"report-email-"));
const captured = [];
const env = {EMAIL_PROVIDER:"smtp",SMTP_HOST:"smtp.resend.com",SMTP_USER:"resend",SMTP_PASS:"test-only",SMTP_FROM:"sender@example.invalid",NEXT_PUBLIC_APP_URL:"http://localhost:3900"};
const load = sourceLoader({"server-only":{},"@/lib/env":{env},"@/lib/monitoring/logger":{logger:{info(){},warn(){}}}});
const {reportEmailPreview} = load("lib/localization/report-email-preview.ts");
const {reportEmailCopy} = load("lib/reports/report-email-copy.ts");
const {reportDeliveryMessage,sendReportDeliveryEmail} = load("lib/reports/report-delivery-service.ts");
const samples = [];
let privatePreviewCount = 0, incompleteCount = 0, rtlCount = 0;
const previousFetch = globalThis.fetch;
globalThis.fetch = async (url,options) => {
  assert.equal(url,"https://api.resend.com/emails");
  assert.equal(options.headers["Idempotency-Key"],"naksharix/report-delivery/SAMPLE");
  const mail = JSON.parse(options.body);
  assert.deepEqual(mail.to,["inbox@example.invalid"]);
  captured.push(mail);
  return Response.json({id:"synthetic-qa-id"});
};
try {
  for(const language of ["en","hi","hinglish"]){
    const message = reportDeliveryMessage({id:"SAMPLE",fullName:"Asha <Sample>",reportSlug:"premium-kundli",language},"inbox@example.invalid");
    assert.equal(message.language,language);
    assert.equal((await sendReportDeliveryEmail(message)).sent,true);
    const mail = captured.at(-1);
    assert.equal(mail.subject,reportEmailCopy(language).subject);
    assert.ok(mail.html.includes("&lt;Sample&gt;") && mail.text.includes("Asha <Sample>"));
  }
  assert.equal(reportDeliveryMessage({id:"SAMPLE",fullName:"Asha",reportSlug:"premium-kundli",language:"ar"},"inbox@example.invalid").language,"en");
  process.env.NODE_ENV = "development";
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  const digest = "b".repeat(64);
  process.env.NAKSHARIX_PRIVATE_LOCALIZATION_PREVIEW_DIR = root;
  process.env.NAKSHARIX_PRIVATE_LOCALIZATION_CORPUS_SHA256 = digest;
  const pairs = Object.fromEntries(Object.entries(reportEmailCopy("en")).filter(([id])=>id!=="version").map(([key,source])=>["email.reportDelivery."+key,[source,"Sample "+key+" <safe>"]]));
  pairs["email.reportDelivery.button"][1]+=" PDF";
  pairs["email.reportDelivery.ready"][1]+=" Naksharix PDF";
  pairs["email.reportDelivery.subject"][1]+=" Naksharix";
  function writeSample(code,entries){
    writeFileSync(path.join(root,code+".json"),JSON.stringify({schemaVersion:1,locale:code,corpusSha256:digest,releaseAuthorized:false,status:"LOCAL_UNREVIEWED_DISPLAY",entries}));
  }
  writeSample("ar",pairs);
  const sample = reportEmailPreview("ar");
  assert.ok(sample && sample.html.includes('dir="rtl"') && sample.html.includes("&lt;safe&gt;"));
  assert.ok(sample.text.includes("example.invalid") && sample.text.includes("SAMPLE"));
  const {["email.reportDelivery.privacy"]:removed,...incomplete} = pairs;
  writeSample("es",incomplete);
  assert.equal(reportEmailPreview("es"),undefined);
  writeSample("it",{...pairs,["email.reportDelivery.privacy"]:["Old source",removed[1]]});
  assert.equal(reportEmailPreview("it"),undefined);
  writeSample("fr",{...pairs,["email.reportDelivery.subject"]:[pairs["email.reportDelivery.subject"][0],"one\ntwo"]});
  assert.equal(reportEmailPreview("fr"),undefined);
  for (const [code, field, target] of [
    ["nl","fallbackTitle","Example headingName"],
    ["pt","supportLabel","Sample referenceLabel  <safe>"],
    ["de","ready","Unbranded private PDF available"],
    ["uk","button","Access your Pdf"],
    ["sv","subject","Sample Naksharix Naksharix subject"],
    ["ca","button","Download MyPDFKit"],
    ["vi","subject","NAKSHARIX"]
  ]) {
    const id = "email.reportDelivery." + field;
    writeSample(code,{...pairs,[id]:[pairs[id][0],target]});
    assert.equal(reportEmailPreview(code),undefined,field+" malformed preview must stay hidden");
  }
  const title = "email.reportDelivery.fallbackTitle";
  writeSample("nl",{...pairs,[title]:[pairs[title][0],"Ein eigenständiges Wort wie Name"]});
  assert.ok(reportEmailPreview("nl"),"a standalone title word must not be misclassified as export metadata");
  process.env.VERCEL_ENV = "preview";
  assert.equal(reportEmailPreview("ar"),undefined);
  delete process.env.VERCEL_ENV;
  process.env.NODE_ENV = "production";
  assert.equal(reportEmailPreview("ar"),undefined);
  process.env.NODE_ENV = "development";
  if(corpusDirectory){
    process.env.NAKSHARIX_PRIVATE_LOCALIZATION_PREVIEW_DIR = corpusDirectory;
    process.env.NAKSHARIX_PRIVATE_LOCALIZATION_CORPUS_SHA256 = corpusHash;
    for(const file of readdirSync(corpusDirectory).filter(f=>f.endsWith(".json"))){
      const code = file.slice(0,-5), result = reportEmailPreview(code);
      if(!result){incompleteCount++;continue;}
      assert.equal(result.code,code);
      assert.ok(result.html.includes('lang="'+code+'"') && result.text.includes("example.invalid"));
      privatePreviewCount++;
      if(result.direction==="rtl")rtlCount++;
      samples.push(result);
    }
    assert.ok(privatePreviewCount>0,"No eligible source-bound email samples in selected corpus");
  } else {
    samples.push(sample);
  }
  const inboxCount = Number(execFileSync("python3",["scripts/qa-report-email-inbox.py"],{encoding:"utf8",input:JSON.stringify([...captured,...samples])}));
  assert.equal(inboxCount,captured.length+samples.length);
  console.log(JSON.stringify({approvedOrderLanguages:3,sourceSamples:privatePreviewCount,incomplete:incompleteCount,rtl:rtlCount,localInbox:inboxCount,externalSends:0}));
} finally {
  globalThis.fetch = previousFetch;
  rmSync(root,{recursive:true,force:true});
}
