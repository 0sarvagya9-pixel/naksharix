import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import Module,{createRequire} from "node:module";
import {PDFDocument,PDFName} from "pdf-lib";
import ts from "typescript";
import {collectRoyalSources} from "./royal-editions/source.mjs";

const args=process.argv.slice(2);
const record=args[1]==="--record";
if(args.length!==(record?2:1))throw Error("Usage: GLOBAL_LANGUAGE_PREVIEW=true node scripts/export-bengali-royal-samples.mjs BENGALI_EDITION_JSON [--record]");
const bundle=path.resolve(args[0]);
const root=process.cwd();
const require=createRequire(path.join(root,"package.json"));
const resolve=Module._resolveFilename,load=Module._load;
Module._resolveFilename=function(name,...rest){return resolve.call(this,name.startsWith("@/")?path.join(root,name.slice(2)):name,...rest);};
Module._load=function(name,...rest){return name==="server-only"?{}:load.call(this,name,...rest);};
require.extensions[".ts"]=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{
  fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}
}).outputText,file);

const {languagePreviewEnabled}=require("@/lib/localization/preview-availability");
if(!languagePreviewEnabled() || process.env.NODE_ENV==="production" && process.env.VERCEL_ENV!=="preview")throw Error("Local or preview development only");
if(JSON.parse(fs.readFileSync(bundle,"utf8")).locale!=="bn")throw Error("A complete Bengali Royal edition is required");
process.env.ASTROLOGY_PROVIDER="own_engine";
process.env.JWT_SECRET??="isolated-fictional-sample-generation-only";
const {AUTO_REPORT_SLUGS}=require("@/lib/reports/automatic-report-input");
const {fictionalSampleRequest,excerptFictionalSample}=require("@/lib/reports/fictional-sample");
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const dir=path.join(root,"artifacts","royal-sample-previews","bn");
fs.mkdirSync(dir,{recursive:true,mode:0o700});
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"naksharix-fictional-samples-"));
const {manifest:source}=collectRoyalSources();
const extensionFiles=["scripts/royal-edition.mjs",...fs.readdirSync("scripts/royal-editions",{recursive:true})
  .map(file=>"scripts/royal-editions/"+file).filter(file=>fs.statSync(file).isFile()).sort(),
  "lib/reports/fictional-sample.ts","scripts/export-bengali-royal-samples.mjs"];
const receipt={version:1,profile:"fixed-fictional-v1",locale:"bn",royalSourceFingerprint:source.fingerprint,
  editionSha256:hash(fs.readFileSync(bundle)),pipelineSha256:hash(JSON.stringify(extensionFiles.map(file=>[file,hash(fs.readFileSync(file))]))),
  releaseAuthorized:false,nativeApprovals:0,samples:[]};
try{
 for(const sku of AUTO_REPORT_SLUGS){
  const fixture=fictionalSampleRequest(sku,"bn"), json=JSON.stringify(fixture);
  const request=path.join(tmp,"request.json"),full=path.join(tmp,"full.pdf");
  fs.writeFileSync(request,json,{mode:0o600});
  execFileSync(process.execPath,["scripts/royal-edition.mjs","render",bundle,request,full],{stdio:["ignore","ignore","inherit"]});
  const raw=fs.readFileSync(full);fs.unlinkSync(full);
  const doc=await PDFDocument.load(raw,{updateMetadata:false}),title=doc.getTitle();
  const prefix="NAKSHARIX | ",suffix=" | staged-royal-"+sku;
  if(doc.catalog.lookup(PDFName.of("Lang")).decodeText()!=="bn" || doc.getPageCount()<3 || !title?.startsWith(prefix) || !title.endsWith(suffix))throw Error("Invalid staged sample source for "+sku);
  const bytes=await excerptFictionalSample(raw,title.slice(prefix.length,-suffix.length),"bn");
  const sample=await PDFDocument.load(bytes,{updateMetadata:false});
  if(sample.getPageCount()!==3 || sample.catalog.lookup(PDFName.of("Lang")).decodeText()!=="bn")throw Error("Invalid excerpt for "+sku);
  const digest=hash(bytes),entry={sku,pages:3,sourcePages:doc.getPageCount(),bytes:bytes.byteLength,sha256:digest,fixtureSha256:hash(json)};
  const destination=path.join(dir,digest);
  fs.mkdirSync(destination,{recursive:true,mode:0o700});
  fs.writeFileSync(path.join(destination,sku+".pdf"),bytes,{mode:0o600});
  receipt.samples.push(entry);
  console.log(sku,entry.sourcePages,"->",entry.pages,digest);
 }
 const stage=path.join(dir,".manifest-"+path.basename(tmp)+".json");
 fs.writeFileSync(stage,JSON.stringify(receipt,null,2)+"\n",{mode:0o600});
 const manifestFile=path.join(dir,"manifest.json");
 fs.renameSync(stage,manifestFile);
 if(record){
  const trusted=path.join(root,"lib","reports","bengali-sample-receipt.json");
  const replacement=trusted+"."+path.basename(tmp);
  fs.copyFileSync(manifestFile,replacement);
  fs.renameSync(replacement,trusted);
 }
 console.log("Generated synthetic excerpts and receipt",dir);
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
