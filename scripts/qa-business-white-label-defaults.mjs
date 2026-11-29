import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module,{createRequire} from "node:module";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";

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
const recorded=baselineRev?null:JSON.parse(fs.readFileSync(fixturePath,"utf8"));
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
const rows=[];let pages=0;
for(const slug of AUTO_REPORT_SLUGS)for(const language of ["en","hi","hinglish"]){
 const prepared=await r31FictionalReport(slug,language),request={requestId:`r31-origin-${slug}-${language}`,templateId:slug,status:"ready_for_generation",expectedInputHash:prepared.expectedInputHash,content:prepared.content,automatedInputValidated:true,customerName:prepared.customerName,reportTitle:prepared.title,language};
 const current=await generatePremiumReportPdf(request);assert.equal(current.generated,true);assert.equal(current.deliveryEnabled,false);assert.equal(current.status,"generated_internal_unverified");
 const shape=await describe(current.bytes),key=slug+"/"+language;
 let expected;
 if(baselineGenerator){const original=await baselineGenerator(request);assert.equal(original.generated,true);expected=await describe(original.bytes);}
 else expected=recorded.rows.find(row=>row.key===key)?.original;
 assert.ok(expected,"Missing approved default fixture: "+key);
 assert.deepEqual(shape,expected,"Unbranded page streams, metadata or TOC links changed: "+key);
 const pdf=await PDFDocument.load(current.bytes,{updateMetadata:false});
 assert.equal(pdf.catalog.lookup(PDFName.of(ROYAL_LAYOUT_PDF_KEY),PDFString).decodeText(),ROYAL_BRANDING_LAYOUT);
 assert.equal(pdf.catalog.lookup(PDFName.of(ROYAL_INPUT_PDF_KEY),PDFString).decodeText(),prepared.expectedInputHash);
 assert.equal(pdf.catalog.lookup(PDFName.of(ROYAL_AS_OF_PDF_KEY),PDFString).decodeText(),prepared.content.metadata.binding.asOfUtc);
 assert.ok(shape.pages>=4&&shape.pages<=30);pages+=shape.pages;
 rows.push({key,original:expected});
 if(evidence)fs.writeFileSync(path.join(evidence,"defaults",slug+"-"+language+".pdf"),current.bytes);
 if(language==="hinglish")console.log("R31_DEFAULT_PRODUCT_PASS "+JSON.stringify({slug,languages:3}));
}
assert.equal(databaseImports,0);assert.equal(brandingImports,0);
const receipt={baselineCommit:baselineRev??recorded.baselineCommit,fixtureVersion:"naksharix-fictional-brand-preview-v1",documents:rows.length,pages,unchangedPageStreams:true,unchangedTocLinks:true,unchangedTitlesAndQcReceipts:true,newLayoutProvenanceOnly:true,featureEnabled:false,databaseImports,brandingImports,externalCalls:0,rows};
if(baselineRev){fs.mkdirSync(path.dirname(fixturePath),{recursive:true});fs.writeFileSync(fixturePath,JSON.stringify(receipt,null,2)+"\n");}
if(evidence)fs.writeFileSync(path.join(evidence,"default-preservation.json"),JSON.stringify(receipt,null,2)+"\n");
console.log("R31_DEFAULTS_PASS "+JSON.stringify({...receipt,rows:undefined}));
