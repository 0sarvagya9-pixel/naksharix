// Source-bound evidence inventory. No translation, reviewer or external delivery is
// assumed to be complete simply because a language appears in the registry.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {fileURLToPath} from "node:url";
import { languageRegistry, existingLocale, deferredLanguageCodes, isDeferredLanguage, inScopeLanguageRegistry } from "../lib/global-languages.mjs";

const hash=value=>crypto.createHash("sha256").update(value).digest("hex");
const requiredChecks=[
  "native-language-review","complete-ui-and-authored-content","dynamic-content-and-cms",
  "kundli-horoscope-panchang-calculation-regression","forms-auth-account-admin",
  "commerce-puja-consultation-payments","pdf-font-shaping-layout-render",
  "report-content-and-delivery","transactional-email-notifications",
  "ai-response-safety-language","seo-canonical-hreflang","mobile-accessibility-rtl",
  "privacy-security-regression"
];

function arg(name){const i=process.argv.indexOf(name);return i<0?undefined:process.argv[i+1];}
const input=arg("--inventory");
const output=arg("--out");
const candidate=arg("--candidate");
const evidenceDir=arg("--evidence");
const corpusPath=arg("--corpus"),draftDir=arg("--draft-dir");
if(Boolean(corpusPath)!==Boolean(draftDir))throw Error("Supply --corpus and --draft-dir together");
if(!input||!output)throw Error("Use --inventory PATH --out PATH [--corpus PATH --draft-dir DIR --candidate CODE --evidence DIR]");
const inventory=JSON.parse(fs.readFileSync(input,"utf8"));
if(inventory.schemaVersion!==1||!Array.isArray(inventory.sourceManifest)||!Array.isArray(inventory.contentModules)||!Array.isArray(inventory.routes))throw Error("Invalid authored-content inventory");
const digest=hash(JSON.stringify(inventory.sourceManifest));
if(digest!==inventory.sourceManifestSha256)throw Error("Inventory hash mismatch");
const active=languageRegistry.filter(e=>existingLocale(e.code));
if(active.map(e=>e.code).sort().join(",")!=="en,hi,hinglish")throw Error("Expansion of the existing locale allowlist requires explicit release review");
const modules=new Set(inventory.contentModules.map(x=>x.path));
const routes=new Set(inventory.routes.map(x=>x.route));
const manifest=new Map(inventory.sourceManifest.map(x=>[x.path,x.sha256]));
// Optional full-corpus evidence. A source inventory by itself remains diagnostic;
// a locale cannot be qualified without its exact reviewed text and full scope.
const scopedCodes=inScopeLanguageRegistry.map(x=>x.code);
const corpus=corpusPath?JSON.parse(fs.readFileSync(corpusPath,"utf8")):null;
const units=new Map();
if(corpus){
  if(corpus.schemaVersion!==1||!Array.isArray(corpus.units)||
    hash(JSON.stringify(corpus.units))!==corpus.corpusSha256||
    JSON.stringify(corpus.targetLocales)!==JSON.stringify(scopedCodes)||!corpus.units.length)
    throw Error("Invalid or out-of-scope corpus");
  for(const unit of corpus.units){
    if(typeof unit.id!=="string"||!unit.id||typeof unit.source!=="string"||
      hash(unit.source)!==unit.sourceSha256||units.has(unit.id))throw Error("Invalid or duplicate source unit");
    units.set(unit.id,unit);
  }
}
// Check the archived inventories against the actual checkout before considering
// qualification. Draft-only reporting is allowed for a historical snapshot.
const repoRoot=fs.realpathSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)),".."));
function verifySourceFiles(entries){
  if(!entries.length)return false;
  const seen=new Set();
  return entries.every(([name,digest])=>{
    if(typeof name!=="string"||typeof digest!=="string"||! /^[a-f0-9]{64}$/.test(digest)||seen.has(name))return false;
    seen.add(name);
    try{const file=fs.realpathSync(path.resolve(repoRoot,name));return file.startsWith(repoRoot+path.sep)&&fs.statSync(file).isFile()&&hash(fs.readFileSync(file))===digest;}catch{return false;}
  });
}
const currentInventory=verifySourceFiles(inventory.sourceManifest.map(x=>[x.path,x.sha256]));
const currentCorpus=corpus&&corpus.sourceHashes&&typeof corpus.sourceHashes==="object"?verifySourceFiles(Object.entries(corpus.sourceHashes)):false;
function readBoundFile(dir,name){
  const root=fs.realpathSync(dir),file=path.resolve(root,name);
  const actual=fs.realpathSync(file);
  if(!actual.startsWith(root+path.sep)||!fs.statSync(actual).isFile()||fs.lstatSync(file).isSymbolicLink())throw Error("Unsafe evidence path");
  const bytes=fs.readFileSync(actual);
  return {bytes,sha256:hash(bytes),data:JSON.parse(bytes.toString("utf8"))};
}
function corpusReview(code){
  if(!corpus)return {available:false,approvedEntries:0,issues:["Full source-bound corpus and draft packs not supplied"]};
  const summary={available:true,sourceUnits:units.size,draftEntries:0,missing:units.size,conflicts:0,approvedEntries:0,issues:[]};
  let pack;
  try{pack=readBoundFile(draftDir,code+".json");}catch{return {...summary,issues:["Missing or invalid source-bound draft pack"]};}
  const p=pack.data;
  if(!p||p.schemaVersion!==1||p.locale!==code||p.corpusSha256!==corpus.corpusSha256||p.releaseAuthorized!==false||!p.entries||typeof p.entries!=="object"||Array.isArray(p.entries)||!Array.isArray(p.missingIds)||!p.conflicts||typeof p.conflicts!=="object"||Array.isArray(p.conflicts))return {...summary,issues:["Invalid or stale draft pack"]};
  const valid=new Map();let malformed=0;
  for(const [id,row] of Object.entries(p.entries)){
    const u=units.get(id);
    if(!u||!row||row.sourceSha256!==u.sourceSha256||typeof row.text!=="string"||!row.text.trim()||/\uFFFD/u.test(row.text)){malformed++;continue;}
    if(code==="en"&&row.text!==u.source){malformed++;continue;}
    valid.set(id,hash(row.text));
  }
  const absent=[...units.keys()].filter(id=>!valid.has(id));
  summary.draftEntries=valid.size;summary.missing=absent.length;summary.conflicts=Object.keys(p.conflicts).length;
  if(!currentInventory||!currentCorpus)summary.issues.push("Source inventory or corpus does not match the current checkout");
  if(malformed)summary.issues.push("Invalid or stale draft entries: "+malformed);
  if(new Set(p.missingIds).size!==p.missingIds.length||JSON.stringify([...p.missingIds].sort())!==JSON.stringify([...absent].sort()))summary.issues.push("Missing-ID ledger mismatch");
  if(summary.missing)summary.issues.push("Missing corpus entries: "+summary.missing);
  if(summary.conflicts)summary.issues.push("Unresolved corpus conflicts: "+summary.conflicts);
  if(!evidenceDir){summary.issues.push("No independent corpus-review receipt supplied");return summary;}
  try{
    const outer=readBoundFile(evidenceDir,code+".json").data;
    const checks=Array.isArray(outer.checks)?outer.checks.filter(c=>c.id==="native-language-review"):[];
    if(checks.length!==1||checks[0].status!=="pass"||typeof checks[0].file!=="string")throw Error("Missing native review check");
    const check=checks[0],review=readBoundFile(evidenceDir,check.file);
    const r=review.data;
    if(review.sha256!==check.sha256||r.schemaVersion!==1||r.purpose!=="NATIVE_FULL_CORPUS_REVIEW"||r.locale!==code||r.corpusSha256!==corpus.corpusSha256||r.sourceManifestSha256!==digest||r.packSha256!==pack.sha256||r.independentReview!==true||r.reviewer!==check.reviewer||typeof r.reviewer!=="string"||!r.reviewer.trim()||typeof r.reviewBasis!=="string"||!r.reviewBasis.trim()||!Array.isArray(r.entries))throw Error("Invalid, incomplete or stale independent corpus receipt");
    const seen=new Set();let rejected=0;
    for(const row of r.entries){
      const id=row?.id,u=units.get(id);
      if(!u||seen.has(id)||!valid.has(id)||row.decision!=="APPROVED"||row.sourceSha256!==u.sourceSha256||row.textSha256!==valid.get(id)){rejected++;continue;}
      seen.add(id);
    }
    summary.approvedEntries=seen.size;
    if(rejected)summary.issues.push("Invalid or duplicate review approvals: "+rejected);
    if(seen.size!==units.size)summary.issues.push("Missing independent entry approvals: "+(units.size-seen.size));
  }catch{summary.issues.push("No valid exact-text independent full-corpus receipt");}
  return summary;
}
function qualify(code) {
  const review=corpusReview(code);
  const issues=[...review.issues];
  if(!evidenceDir)return {eligible:false,corpusReview:review,issues:[...issues,"No source-bound review receipts supplied"]};
  const root=path.resolve(evidenceDir);
  const receiptPath=path.resolve(root,code+".json");
  if(!fs.existsSync(receiptPath))return {eligible:false,corpusReview:review,issues:[...issues,"No locale review receipt"]};
  let receipt;
  try{receipt=JSON.parse(fs.readFileSync(receiptPath,"utf8"));}catch{return {eligible:false,corpusReview:review,issues:[...issues,"Invalid locale receipt JSON"]};}
  if(receipt.locale!==code||receipt.sourceManifestSha256!==digest)issues.push("Wrong language or stale source version");
  if(!Array.isArray(receipt.modules)||!Array.isArray(receipt.routes)||!Array.isArray(receipt.checks))return {eligible:false,corpusReview:review,issues:[...issues,"Missing receipt inventories"]};
  const reviewedModules=new Set(receipt.modules.filter(x=>x.status==="reviewed"&&x.sha256===manifest.get(x.path)).map(x=>x.path));
  const reviewedRoutes=new Set(receipt.routes.filter(x=>x.status==="reviewed").map(x=>x.route));
  const missingModules=[...modules].filter(x=>!reviewedModules.has(x));
  const missingRoutes=[...routes].filter(x=>!reviewedRoutes.has(x));
  if(missingModules.length)issues.push("Missing or stale module reviews: "+missingModules.length);
  if(missingRoutes.length)issues.push("Missing route reviews: "+missingRoutes.length);
  for(const id of requiredChecks){
    const matches=receipt.checks.filter(x=>x.id===id);
    if(matches.length!==1){issues.push("Missing or duplicate check "+id);continue;}
    const check=matches[0];
    if(check.status!=="pass"||typeof check.reviewer!=="string"||!check.reviewer.trim()||typeof check.file!=="string"||typeof check.sha256!=="string"){issues.push("Unqualified check "+id);continue;}
    const file=path.resolve(root,check.file);
    try {
      const actual=fs.realpathSync(file);
      if(!actual.startsWith(fs.realpathSync(root)+path.sep)||!fs.statSync(actual).isFile()||hash(fs.readFileSync(actual))!==check.sha256)issues.push("Invalid evidence file "+id);
    } catch {issues.push("Missing evidence file "+id);}
  }
  return {eligible:issues.length===0,corpusReview:review,issues};
}
if(candidate&&!languageRegistry.some(e=>e.code===candidate))throw Error("Unknown locale candidate");
const rows=languageRegistry.map(entry=>({code:entry.code,group:entry.group,currentUi: Boolean(existingLocale(entry.code)),deferred:isDeferredLanguage(entry.code),...(isDeferredLanguage(entry.code)?{eligible:false,issues:["Owner-deferred on 2026-12-01; excluded from current release, not passed"]}:qualify(entry.code))}));
const result={sourceManifestSha256:digest,contentModuleCount:modules.size,routePatternCount:routes.size,
  requiredChecks,registryCount:rows.length,inScopeCount:inScopeLanguageRegistry.length,deferredLocales:deferredLanguageCodes,existingUiCount:active.length,
  evidenceQualifiedCount:rows.filter(x=>x.eligible).length,
  currentInventory,currentCorpus,
  corpusSha256:corpus?.corpusSha256??null,corpusSourceUnits:corpus?units.size:null,
  corpusDraftEntries:rows.reduce((n,r)=>n+(r.corpusReview?.draftEntries??0),0),
  corpusMissingEntries:corpus?rows.reduce((n,r)=>n+(r.corpusReview?.missing??0),0):null,
  corpusApprovedEntries:rows.reduce((n,r)=>n+(r.corpusReview?.approvedEntries??0),0),
  note:"Exact entry hashes and supplied review receipts are evidence checks, not verification of reviewer identity or semantic competence. Original module, route and functional gates remain mandatory. This script never activates a locale.",
  languages:rows};
fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true});
fs.writeFileSync(output,JSON.stringify(result,null,2)+"\n");
console.log(JSON.stringify({registryCount:rows.length,existingUiCount:active.length,evidenceQualifiedCount:result.evidenceQualifiedCount,contentModuleCount:modules.size,routePatternCount:routes.size}));
if(candidate&&!rows.find(x=>x.code===candidate)?.eligible)process.exitCode=1;
