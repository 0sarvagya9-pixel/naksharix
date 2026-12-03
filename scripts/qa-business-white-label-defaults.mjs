import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module,{createRequire} from "node:module";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";

import { defaultRoyalShape, verifyRoyalShapeControls } from "./r31-default-shape.mjs";

const fixtureMetadata = {
  baselineCommit: "16e2b0a38396d8371e70e945cc245a48d4d80971",
  baselineTree: "a280f1943ebdfb88422087b0f166e0494c7eab0e",
  legacyFixtureSha256: "921add05c7b3ca67c557a6d681f7e1c9e2a39ffe77c68f81ad42e0da4454dc48",
  fixtureVersion: "royal-defaults-v2",
};
// To reproduce, run this script with the pinned tree as the working directory
// and an absolute output path. Normal CI never writes either baseline.
const capturePath = process.argv[2] === "--capture-royal-fixture" ? process.argv[3] : undefined;
if (process.argv.length > 2) {
  assert.ok(capturePath && process.argv.length === 4, "Usage: --capture-royal-fixture OUT.json");
  const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
  assert.equal(git("rev-parse", "HEAD^{tree}"), fixtureMetadata.baselineTree, "Capture only from the independently verified Royal tree");
  git("diff", "--exit-code", "HEAD", "--", ".");
  assert.equal(git("ls-files", "--others", "--exclude-standard"), "", "Capture requires a clean source checkout");
}
process.env.NODE_ENV="test";
process.env.ASTROLOGY_PROVIDER="own_engine";
process.env.B2B_INTEGRATION_ENABLED="false";
process.env.B2B_WHITE_LABEL_ENABLED="false";
assert.notEqual(process.env.VERCEL_ENV,"production");
globalThis.fetch=async()=>{throw Error("R31_DEFAULT_NETWORK_FORBIDDEN");};
const require=createRequire(import.meta.url),ts=require("typescript");
const baselineRev=process.env.R31_COMPARE_BASELINE_REV;
if(baselineRev)assert.equal(baselineRev,"a224f03b78c94ea5ae83ae9009b07c8e49e67547","Only the reviewed pre-R31 renderer may establish this baseline");
const originalResolve=Module._resolveFilename,originalLoad=Module._load;
Module._resolveFilename=function(name,...args){return originalResolve.call(this,name.startsWith("@/")?path.resolve(name.slice(2)):name,...args);};
let databaseImports=0,brandingImports=0,baselineLoading=false;
const baselineModules=new Map();
function baselineModule(file){
 if(baselineModules.has(file))return baselineModules.get(file).exports;
 const source=execFileSync("git",["show",baselineRev+":"+file],{encoding:"utf8"});
 const loadedModule=new Module(path.resolve(file));loadedModule.filename=path.resolve(file);loadedModule.paths=Module._nodeModulePaths(path.dirname(loadedModule.filename));baselineModules.set(file,loadedModule);
 loadedModule._compile(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,loadedModule.filename);
 return loadedModule.exports;
}
Module._load=function(name,...args){
 if(name==="server-only")return {};
 if(name==="@/lib/db"){databaseImports++;throw Error("DEFAULT_REPORT_MUST_NOT_IMPORT_DATABASE");}
 if(name==="@/lib/business-integrations/white-label/context"){brandingImports++;throw Error("DEFAULT_REPORT_MUST_NOT_IMPORT_BRAND_APPROVALS");}
 if(baselineLoading&&name==="@/lib/reports/editorial-pdf")return baselineModule("lib/reports/editorial-pdf.ts");
 return originalLoad.call(this,name,...args);
};
require.extensions[".ts"]=function(module,file){module._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);};
const {PDFDocument,PDFArray,PDFRawStream,PDFName,PDFString,decodePDFRawStream}=require("pdf-lib");
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const {AUTO_REPORT_SLUGS}=require("@/lib/reports/automatic-report-input");
const {r31FictionalReport}=require("@/lib/business-integrations/white-label/fixtures");
const {generatePremiumReportPdf}=require("@/lib/reports/premium-report-generation-service");
const {ROYAL_BRANDING_LAYOUT,ROYAL_LAYOUT_PDF_KEY,ROYAL_INPUT_PDF_KEY,ROYAL_AS_OF_PDF_KEY}=require("@/lib/reports/royal-layout");
let baselineGenerator;
if(baselineRev){baselineLoading=true;baselineGenerator=baselineModule("lib/reports/premium-report-generation-service.ts").generatePremiumReportPdf;baselineLoading=false;}
const fixturePath=path.resolve("tests/fixtures/r31-unbranded-defaults-v1.json");
assert.equal(hash(fs.readFileSync(fixturePath)), fixtureMetadata.legacyFixtureSha256, "Original pre-R31 fixture changed");
const recorded = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
assert.ok(!(baselineRev && capturePath), "Choose one renderer checkpoint");
const active = baselineRev || capturePath ? null : JSON.parse(fs.readFileSync("tests/fixtures/r31-unbranded-defaults-v2.json", "utf8"));
const entries = active ? new Map(active.rows.map(row => [row.key, row.shape])) : null;
if (active) {
  assert.deepEqual(active.provenance, fixtureMetadata, "Incorrect Royal checkpoint provenance");
  assert.equal(entries.size, 45);
  assert.equal(active.rows.length, 45);
}
const evidence=process.env.R31_EVIDENCE_DIR?path.resolve(process.env.R31_EVIDENCE_DIR):null;
if(evidence)fs.mkdirSync(path.join(evidence,"defaults"),{recursive:true});
async function describe(bytes){
 const pdf=await PDFDocument.load(bytes,{updateMetadata:false});
 return {
  pages:pdf.getPageCount(),title:pdf.getTitle(),receipt:pdf.getKeywords(),
  streams:pdf.getPages().map(page=>{
   const raw=page.node.Contents(),streams=raw instanceof PDFArray?raw.asArray().map(ref=>pdf.context.lookup(ref,PDFRawStream)):[raw];
   return streams.map(stream=>hash(decodePDFRawStream(stream).decode()));
  }),
  annotations:pdf.getPages().map(page=>page.node.Annots()?.asArray().map(ref=>pdf.context.lookup(ref).toString())??[])
 };
}
const rows=[];let pages=0,streams=0,links=0;
for(const slug of AUTO_REPORT_SLUGS)for(const language of ["en","hi","hinglish"]){
 const prepared=await r31FictionalReport(slug,language),request={requestId:`r31-origin-${slug}-${language}`,templateId:slug,status:"ready_for_generation",expectedInputHash:prepared.expectedInputHash,content:prepared.content,automatedInputValidated:true,customerName:prepared.customerName,reportTitle:prepared.title,language};
 const current=await generatePremiumReportPdf(request);assert.equal(current.generated,true);assert.equal(current.deliveryEnabled,false);assert.equal(current.status,"generated_internal_unverified");
 const key=slug+"/"+language,shape=await defaultRoyalShape(current.bytes);
 const historical=recorded.rows.find(row=>row.key===key);
 assert.ok(historical,"Missing original pre-R31 product/language "+key);
 if(baselineGenerator){
  const original=await baselineGenerator(request);assert.equal(original.generated,true);
  assert.deepEqual(await describe(original.bytes),historical.original,"Pre-R31 renderer changed: "+key);
  assert.deepEqual(await describe(current.bytes),historical.original,"Current rendering differs from pre-R31: "+key);
 }else if(entries){
  assert.deepEqual(shape,entries.get(key),"Unbranded Royal streams, title, QC receipt, annotations or actual destination pages changed: "+key);
 }
 if (entries && rows.length === 0) await verifyRoyalShapeControls(current.bytes, shape);
 const pdf=await PDFDocument.load(current.bytes,{updateMetadata:false});
 assert.equal(pdf.catalog.lookup(PDFName.of(ROYAL_LAYOUT_PDF_KEY),PDFString).decodeText(),ROYAL_BRANDING_LAYOUT);
 assert.equal(pdf.catalog.lookup(PDFName.of(ROYAL_INPUT_PDF_KEY),PDFString).decodeText(),prepared.expectedInputHash);
 assert.equal(pdf.catalog.lookup(PDFName.of(ROYAL_AS_OF_PDF_KEY),PDFString).decodeText(),prepared.content.metadata.binding.asOfUtc);
 assert.ok(shape.pages>=4&&shape.pages<=30);pages+=shape.pages;
 streams+=shape.streamCount;links+=shape.destinations.length;rows.push({key,shape});
 if(evidence)fs.writeFileSync(path.join(evidence,"defaults",slug+"-"+language+".pdf"),current.bytes);
 if(language==="hinglish")console.log("R31_DEFAULT_PRODUCT_PASS "+JSON.stringify({slug,languages:3}));
}
assert.equal(databaseImports,0);assert.equal(brandingImports,0);
const receipt={...fixtureMetadata,documents:rows.length,pages,streams,links,unchangedPageStreams:!capturePath,unchangedTocLinks:!capturePath,unchangedTitlesAndQcReceipts:!capturePath,featureEnabled:false,databaseImports,brandingImports,externalCalls:0,rows};
assert.equal(rows.length,45);
if(capturePath)fs.writeFileSync(path.resolve(capturePath),JSON.stringify({provenance:fixtureMetadata,rows},null,2)+"\n",{flag:"wx"});
if(evidence)fs.writeFileSync(path.join(evidence,"default-preservation.json"),JSON.stringify(receipt,null,2)+"\n");
console.log((capturePath?"R31_ROYAL_FIXTURE_CAPTURED ":"R31_DEFAULTS_PASS ")+JSON.stringify({...receipt,rows:undefined}));
