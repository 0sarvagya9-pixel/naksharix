import assert from "node:assert/strict";
import {readFileSync, writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import Module from "node:module";
import path from "node:path";
const require=createRequire(import.meta.url), ts=require("typescript");
const original=Module._resolveFilename, load=Module._load;
Module._resolveFilename=function(name,...args){return original.call(this,name.startsWith("@/")?path.resolve(name.slice(2)):name,...args);};
Module._load=function(name,...args){return name==="server-only"?{}:load.call(this,name,...args);};
require.extensions[".ts"]=(mod,file)=>mod._compile(ts.transpileModule(readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);

const {PDFDocument,rgb}=require("pdf-lib");
const {createMultiscriptText}=require("@/lib/pdf/multiscript-text");
const samples=[
  "Asha Mehra", "आशा मेहरा", "Łukasz Žukauskas", "Αλέξανδρος Παππάς", "Софья Иванова", "អក្សរខ្មែរ",
  "أحمد بن علي 2026", "שרה כהן 42", "ஆனந்தி சென்னை", "মৈত্রী কলকাতা", "హైదరాబాదు",
  "ਅੰਮ੍ਰਿਤਸਰ", "ગુજરાતી", "ಕನ್ನಡ", "തിരുവനന്തപുരം", "ଓଡ଼ିଆ", "ศิริพร เชียงใหม่", "ພາສາລາວ",
  "မြန်မာဘာသာ", "කොළඹ", "አዲስ አበባ", "თბილისი", "Երևան", "ދިވެހި", "ᱥᱟᱱᱛᱟᱲᱤ",
  "ꯃꯤꯇꯩ", "བོད་ཡིག", "東京漢字", "서울", "中文"
];
const doc=await PDFDocument.create(), text=await createMultiscriptText(doc,samples);
for(const [i,s] of samples.entries()){
  const page=doc.addPage([480,160]);
  assert.ok(text.measure(s,23)>0);
  for(const line of text.wrap(s+s+s,160,23))assert.ok(text.measure(line,23)<=160);
  text.draw(page,s,35,80,23,"body",rgb(0,0,0));
  if(process.env.REPORT_TEXT_OUT)console.log(i+1,s);
}
assert.throws(()=>text.measure("😀",12),/SCRIPT_REVIEW_REQUIRED/);
const bytes=await doc.save(),reopened=await PDFDocument.load(bytes);
assert.equal(reopened.getPageCount(),samples.length);
if(process.env.REPORT_TEXT_OUT)writeFileSync(process.env.REPORT_TEXT_OUT,bytes);
console.log("Shared PDF font and wrap checks passed for",samples.length,"samples.");

process.env.ASTROLOGY_PROVIDER="own_engine";
const {assembleAutomaticPaidReport}=require("@/lib/reports/automatic-report-content");
const {generatePremiumReportPdf}=require("@/lib/reports/premium-report-generation-service");
const {PDFName}=require("pdf-lib");
const profile={name:"নন্দিনী أحمد",gender:"female",dateOfBirth:"1992-05-18",timeOfBirth:"08:15",birthPlace:"தில்லி",latitude:28.6139,longitude:77.209,timezone:5.5};
const now=new Date("2026-11-26T12:00:00Z"), slug="career-report", language="hinglish";
const assembled=await assembleAutomaticPaidReport({slug,birth:profile,extra:{confirmed:true,birthZone:"Asia/Kolkata"},question:"मेरे कार्यについて教えてください",language,now});
const generated=await generatePremiumReportPdf({requestId:"multiscript-personalization",templateId:slug,status:"ready_for_generation",content:assembled.content,automatedInputValidated:true,reportTitle:assembled.title,customerName:profile.name,language});
assert.ok(generated.generated);
const report=await PDFDocument.load(generated.bytes);
assert.equal(report.catalog.lookup(PDFName.of("Lang")).decodeText(),"hi-Latn-IN");
assert.ok(report.getPageCount()>4);
if(process.env.REPORT_NATIVE_OUT)writeFileSync(process.env.REPORT_NATIVE_OUT,generated.bytes);
console.log("Full mixed-script Royal career report passed,",report.getPageCount(),"pages.");

// Regional Han forms differ within a single code point. Keep the source word
// and extracted Unicode identical while selecting the edition-specific outline.
for(const locale of ["ja","ko","zh-Hans","zh-Hant"]){
  const regional=await PDFDocument.create(),page=regional.addPage([180,110]);
  const value="骨漢刃",ink=await createMultiscriptText(regional,[value],locale);
  ink.draw(page,value,20,35,32,"body",rgb(0,0,0));
  const result=await regional.save();
  if(process.env.REPORT_TEXT_OUT)writeFileSync(path.join(path.dirname(process.env.REPORT_TEXT_OUT),"han-"+locale+".pdf"),result);
}

const staged=await generatePremiumReportPdf({requestId:"synthetic-rtl-layout",templateId:slug,status:"ready_for_generation",content:assembled.content,
  automatedInputValidated:true,reportTitle:"اختبار تخطيط التقرير",customerName:profile.name,language,editionLocale:"ar-EG",editionFontSamples:["اختبار تخطيط التقرير"]});
assert.ok(staged.generated);
const rtlDoc=await PDFDocument.load(staged.bytes);
assert.equal(rtlDoc.catalog.lookup(PDFName.of("Lang")).decodeText(),"ar-EG");
const annotations=rtlDoc.getPage(1).node.Annots();
assert.ok(annotations.size()>4);
if(process.env.REPORT_TEXT_OUT)writeFileSync(path.join(path.dirname(process.env.REPORT_TEXT_OUT),"rtl-layout.pdf"),staged.bytes);
console.log("Verified four regional CJK specimens and RTL Royal layout with",annotations.size(),"contents links.");

const route=require("@/app/reports/[slug]/sample/[language]/route").GET;
async function requestSample(slug,language){
  return route(new Request("https://test.invalid/reports/"+slug+"/sample/"+language),{params:Promise.resolve({slug,language})});
}
assert.equal((await requestSample("unknown-slug","hi")).status,404);
assert.equal((await requestSample("career-report","unknown")).status,404);
for(const language of ["hi","hinglish"]){
  const res=await requestSample("career-report",language);
  assert.equal(res.status,200);
  assert.equal(res.headers.get("content-language"),language==="hi"?"hi":"hi-Latn");
  const bytes=new Uint8Array(await res.arrayBuffer()),doc=await PDFDocument.load(bytes);
  assert.equal(doc.getPageCount(),3);
  assert.match(doc.getTitle(),language==="hi"?/काल्पनिक नमूना/:/KALPANIK SAMPLE/);
  if(process.env.REPORT_TEXT_OUT)writeFileSync(path.join(path.dirname(process.env.REPORT_TEXT_OUT),"sample-"+language+".pdf"),bytes);
}
console.log("Localized public sample route produced both three-page editions and rejected invalid inputs.");
