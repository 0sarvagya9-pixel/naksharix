// Source-bound evidence inventory. No translation, reviewer or external delivery is
// assumed to be complete simply because a language appears in the registry.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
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
if(!input||!output)throw Error("Use --inventory PATH --out PATH [--candidate CODE --evidence DIR]");
const inventory=JSON.parse(fs.readFileSync(input,"utf8"));
if(inventory.schemaVersion!==1||!Array.isArray(inventory.sourceManifest)||!Array.isArray(inventory.contentModules)||!Array.isArray(inventory.routes))throw Error("Invalid authored-content inventory");
const digest=hash(JSON.stringify(inventory.sourceManifest));
if(digest!==inventory.sourceManifestSha256)throw Error("Inventory hash mismatch");
const active=languageRegistry.filter(e=>existingLocale(e.code));
if(active.map(e=>e.code).sort().join(",")!=="en,hi,hinglish")throw Error("Expansion of the existing locale allowlist requires explicit release review");
const modules=new Set(inventory.contentModules.map(x=>x.path));
const routes=new Set(inventory.routes.map(x=>x.route));
const manifest=new Map(inventory.sourceManifest.map(x=>[x.path,x.sha256]));
function qualify(code) {
  const issues=[];
  if(!evidenceDir)return {eligible:false,issues:["No source-bound review receipts supplied"]};
  const root=path.resolve(evidenceDir);
  const receiptPath=path.resolve(root,code+".json");
  if(!fs.existsSync(receiptPath))return {eligible:false,issues:["No locale review receipt"]};
  let receipt;
  try{receipt=JSON.parse(fs.readFileSync(receiptPath,"utf8"));}catch{return {eligible:false,issues:["Invalid locale receipt JSON"]};}
  if(receipt.locale!==code||receipt.sourceManifestSha256!==digest)issues.push("Wrong language or stale source version");
  if(!Array.isArray(receipt.modules)||!Array.isArray(receipt.routes)||!Array.isArray(receipt.checks))return {eligible:false,issues:[...issues,"Missing receipt inventories"]};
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
  return {eligible:issues.length===0,issues};
}
if(candidate&&!languageRegistry.some(e=>e.code===candidate))throw Error("Unknown locale candidate");
const rows=languageRegistry.map(entry=>({code:entry.code,group:entry.group,currentUi: Boolean(existingLocale(entry.code)),deferred:isDeferredLanguage(entry.code),...(isDeferredLanguage(entry.code)?{eligible:false,issues:["Owner-deferred on 2026-12-01; excluded from current release, not passed"]}:qualify(entry.code))}));
const result={sourceManifestSha256:digest,contentModuleCount:modules.size,routePatternCount:routes.size,
  requiredChecks,registryCount:rows.length,inScopeCount:inScopeLanguageRegistry.length,deferredLocales:deferredLanguageCodes,existingUiCount:active.length,
  evidenceQualifiedCount:rows.filter(x=>x.eligible).length,
  note:"Evidence completeness is not a substitute for independent review, release authorization, actual translation or production testing. This script never activates a locale.",
  languages:rows};
fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true});
fs.writeFileSync(output,JSON.stringify(result,null,2)+"\n");
console.log(JSON.stringify({registryCount:rows.length,existingUiCount:active.length,evidenceQualifiedCount:result.evidenceQualifiedCount,contentModuleCount:modules.size,routePatternCount:routes.size}));
if(candidate&&!rows.find(x=>x.code===candidate)?.eligible)process.exitCode=1;
