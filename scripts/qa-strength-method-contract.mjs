import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {createRequire} from "node:module";
import {qualifyReviewedStrengthMethod, loadReviewedStrengthLedger, strengthEvidenceDigest as digest} from "./lib/strength-method-adjudication.mjs";

const root = path.resolve(process.env.STRENGTH_METHOD_SOURCE_ROOT ?? process.cwd());
const dependencyRoot = process.cwd();
const require = createRequire(path.join(dependencyRoot, "package.json"));
const ts = require("typescript");
const ledger = loadReviewedStrengthLedger(root);
const rebases = new Map(ledger.metadataRebases.map(row => [row.path, row]));
let assertions = 0;
const equal = (a,b,message) => {assert.deepEqual(a,b,message);assertions++;};
const check = (value,message) => {assert.ok(value,message);assertions++;};
function currentPath(relative) {
  const preferred=path.join(root,relative);
  return fs.existsSync(preferred)?preferred:path.join(dependencyRoot,relative);
}
function restoredSource(relative) {
  const plan=rebases.get(relative), candidate=fs.readFileSync(currentPath(relative),"utf8");
  if(!plan)return candidate;
  equal(digest(candidate),plan.candidateSha256,`Candidate pin ${relative}`);
  check(candidate.startsWith(plan.importInsertion),`Import prefix ${relative}`);
  let original=candidate.slice(plan.importInsertion.length);
  for(const replacement of [...plan.replacements].reverse()){
    equal(original.split(replacement.after).length,2,`Unique reversal ${relative}`);
    original=original.replace(replacement.after,replacement.before);
  }
  equal(digest(original),plan.originalSha256,`Exact E restoration ${relative}`);
  return original;
}
for(const relative of rebases.keys())restoredSource(relative);
// The localization extractor identifies this exact variable initializer. A
// function wrapper would hide the owner even if runtime JSON stayed equal.
function educationInitializer(text){
 const source=ts.createSourceFile("lib/kundli-education.ts",text,ts.ScriptTarget.Latest,true);
 let found;
 function visit(node){if(ts.isVariableDeclaration(node)&&ts.isIdentifier(node.name)&&node.name.text==="kundliEducation")found=node.initializer;ts.forEachChild(node,visit);}
 visit(source);check(found,"Education owner declaration exists");
 let inner=found;
 while(ts.isAsExpression(inner)||ts.isSatisfiesExpression(inner)||ts.isParenthesizedExpression(inner))inner=inner.expression;
 check(ts.isObjectLiteralExpression(inner),"Existing corpus extractor reaches the object initializer without a call wrapper");
 return found.getText(source);
}
equal(educationInitializer(fs.readFileSync(currentPath("lib/kundli-education.ts"),"utf8")),educationInitializer(restoredSource("lib/kundli-education.ts")),"Exact original localized education initializer and source IDs preserved");
const packageScripts=JSON.parse(fs.readFileSync(currentPath("package.json"),"utf8")).scripts;
for(const [name,file] of [["qa:strength-method-contract","qa-strength-method-contract.mjs"],["qa:legacy-kundli-provider","qa-legacy-kundli-provider.mjs"]]){
 equal(packageScripts[name],`node scripts/${file}`,`Registered native hook ${name}`);
 equal(packageScripts["qa:all"].split(`npm run ${name}`).length-1,1,`Native qa:all includes ${name} once`);
}

// Reuse the existing captured194 only as an adversarial gate fixture. This is
// not a fresh original194 execution and is never labelled a native run.
const gateInput={schemaVersion:1,sourceCommit:"fixture-source-preservation-check",sourceHashes:structuredClone(ledger.currentSourcePins),
  originalToleranceVirupas:.25,qualification:"BLOCKED",publicEnabled:false,expertCertified:false,comparisons:structuredClone(ledger.baselineComparisons)};
const gate=qualifyReviewedStrengthMethod(gateInput,{root});
equal(gate.raw,{compared:194,passed:144,failed:50,toleranceVirupas:.25,qualification:"BLOCKED",strictParityPassed:false},"Raw evidence preserved");
equal(gate.adjudication.unresolved,0,"Every captured failure has reviewed lineage");
const mutations=[
  ["widen tolerance",r=>r.originalToleranceVirupas=1],
  ["change expected",r=>r.comparisons[0].result.rows[0].expected+=1],
  ["change actual",r=>r.comparisons[0].result.rows[0].actual+=1],
  ["change delta",r=>r.comparisons[0].result.rows[0].delta=0],
  ["hide failure",r=>r.comparisons[0].result.rows.find(x=>!x.pass).pass=true],
  ["change input",r=>r.comparisons[0].input.time="00:00:00"],
  ["omit row",r=>r.comparisons[0].result.rows.pop()],
  ["duplicate row",r=>r.comparisons[0].result.rows.push(r.comparisons[0].result.rows[0])],
  ["remove dependency",r=>r.comparisons[0].result.rows.find(x=>x.disposition==="inherited").dependencies=[]],
  ["change source",r=>r.sourceHashes[Object.keys(r.sourceHashes)[0]]="0".repeat(64)],
  ["omit source",r=>delete r.sourceHashes[Object.keys(r.sourceHashes)[0]]],
  ["activate public",r=>r.publicEnabled=true],
  ["invent expertise",r=>r.expertCertified=true],
  ["relabel parity",r=>r.qualification="NUMERICAL_PARITY_ONLY"],
  ["change counts",r=>r.comparisons[0].result.failed=0]
];
for(const [name,mutate] of mutations){const bad=structuredClone(gateInput);mutate(bad);assert.throws(()=>qualifyReviewedStrengthMethod(bad,{root}),undefined,name);assertions++;}
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),"naksharix-method-gate-"));
try{
 const ledgerPath="fixtures/astrology/strength-method-adjudications.json";
 fs.mkdirSync(path.dirname(path.join(temporary,ledgerPath)),{recursive:true});
 fs.writeFileSync(path.join(temporary,ledgerPath),fs.readFileSync(path.join(root,ledgerPath),"utf8")+" ");
 assert.throws(()=>loadReviewedStrengthLedger(temporary),/ADJUDICATION_LEDGER_CHANGED/);assertions++;
 fs.copyFileSync(path.join(root,ledgerPath),path.join(temporary,ledgerPath));
 const first=Object.keys(ledger.currentSourcePins)[0];
 fs.mkdirSync(path.dirname(path.join(temporary,first)),{recursive:true});
 fs.writeFileSync(path.join(temporary,first),fs.readFileSync(currentPath(first),"utf8")+"\n// changed\n");
 assert.throws(()=>qualifyReviewedStrengthMethod(gateInput,{root:temporary}),/CURRENT_SOURCE_CHANGED/);assertions++;
 fs.unlinkSync(path.join(temporary,first));
 for(const relative of new Set([...Object.keys(ledger.currentSourcePins),...Object.keys(ledger.currentConsumerPins)])){
  const target=path.join(temporary,relative);fs.mkdirSync(path.dirname(target),{recursive:true});fs.symlinkSync(currentPath(relative),target);
 }
 for(const [relative,error] of [["lib/astrology/calculation-contract.ts",/CURRENT_SOURCE_CHANGED/],["lib/localization/vedic-terminology.json",/CONSUMER_SOURCE_CHANGED/]]){
  const target=path.join(temporary,relative);fs.unlinkSync(target);fs.writeFileSync(target,fs.readFileSync(currentPath(relative),"utf8")+" ");
  assert.throws(()=>qualifyReviewedStrengthMethod(gateInput,{root:temporary}),error,`Independent byte tamper ${relative}`);assertions++;
  fs.unlinkSync(target);fs.symlinkSync(currentPath(relative),target);
 }
}finally{fs.rmSync(temporary,{recursive:true,force:true});}

// Two isolated module graphs let the exact old serialized DTO be compared with
// the actual candidate producer. No database, network, paid call, or PDF render.
process.env.NODE_ENV="test";process.env.ASTROLOGY_PROVIDER="own_engine";
process.env.NEXT_PUBLIC_APP_URL="http://localhost:3000";
globalThis.fetch=async()=>{throw Error("NETWORK_FORBIDDEN_IN_METHOD_CONTRACT_QA");};
const NativeDate=Date, fixed="2026-11-26T12:00:00.000Z";
globalThis.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[fixed]));}static now(){return NativeDate.parse(fixed);}};
const birth={name:"Asha Test",gender:"female",dateOfBirth:"1992-05-18",timeOfBirth:"08:15",birthPlace:"Delhi, India",latitude:28.6139,longitude:77.209,timezone:"5.5",language:"en"};
const partner={...birth,name:"Ravi Test",gender:"male",dateOfBirth:"1991-11-23",timeOfBirth:"17:20",birthPlace:"Mumbai, India",latitude:19.076,longitude:72.8777};
function graph(original){
 const cache=new Map();
 function load(relative){
  relative=relative.replaceAll("\\","/");
  let resolved=relative;
  if(!/\.(?:ts|tsx|js|json|mjs)$/.test(resolved))resolved=[relative+".ts",relative+".tsx",relative+".json",relative+"/index.ts"].find(p=>fs.existsSync(currentPath(p)));
  if(!resolved)throw Error(`MODULE_NOT_FOUND ${relative}`);
  if(cache.has(resolved))return cache.get(resolved).exports;
  if(resolved.endsWith(".json")){const value=JSON.parse(fs.readFileSync(currentPath(resolved),"utf8"));cache.set(resolved,{exports:value});return value;}
  const source=original?restoredSource(resolved):fs.readFileSync(currentPath(resolved),"utf8");
  const loadedModule={exports:{}};cache.set(resolved,loadedModule);
  const compiled=ts.transpileModule(source,{fileName:resolved.replace(/\.m?js$/,".ts"),compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true,jsx:ts.JsxEmit.ReactJSX}});
  const localRequire=request=>{
   if(request==="server-only")return {};
   if(request==="@/lib/db")return {prisma:{kundliReport:{findFirst:async args=>args.where.userId==="review-owner"&&args.where.id==="review-chart"?birth:null}}};
   if(request==="@/lib/business-integrations/chart-pdf")return {renderPartnerChartPdf:()=>{throw Error("PDF_RENDER_NOT_IN_THIS_SCOPE");}};
   if(request.startsWith("@/"))return load(request.slice(2));
   if(request.startsWith("."))return load(path.posix.normalize(path.posix.join(path.posix.dirname(resolved),request)));
   return require(request);
  };
  new Function("require","module","exports","__filename","__dirname",compiled.outputText)(localRequire,loadedModule,loadedModule.exports,currentPath(resolved),path.dirname(currentPath(resolved)));
  return loadedModule.exports;
 }
 return load;
}
const old=graph(true),current=graph(false),contract=current("lib/astrology/calculation-contract");
const terminology=JSON.parse(fs.readFileSync(currentPath(contract.calculationMethodContract.terminologyRegistry.path),"utf8"));
equal(terminology.schemaVersion,contract.calculationMethodContract.terminologyRegistry.schemaVersion,"Canonical terminology schema identity");
equal(digest(fs.readFileSync(currentPath(contract.calculationMethodContract.terminologyRegistry.path))),contract.calculationMethodContract.terminologyRegistry.sha256,"Canonical terminology bytes stay pinned");
for(const id of ["rashi","nakshatra","bhava","panchang"])check(terminology.entries.some(row=>row.id===id),`Existing canonical term ${id}`);
const dtoChecks=[];
function preserved(name,a,b,consumer){
 equal(JSON.stringify(b),JSON.stringify(a),`${name}: exact serialized DTO`);
 if(consumer){const binding=contract.calculationContractFor(b);equal(binding?.consumer,consumer,`${name}: actual producer binding`);equal(binding?.contract,contract.calculationMethodContract,`${name}: same descriptor`);}
 dtoChecks.push({name,sha256:digest(JSON.stringify(b)),consumer:consumer??null,exactLegacyJson:true});
}
const oldChart=old("lib/astrology/premium-engine/chart").calculateInternalChart(birth);
const chart=current("lib/astrology/premium-engine/chart").calculateInternalChart(birth);
preserved("canonical chart",oldChart,chart,"natal_chart");
const oldProvider=old("lib/astrology/provider").getAstrologyProvider(), provider=current("lib/astrology/provider").getAstrologyProvider();
const oldA=await oldProvider.getBirthChart(birth),a=await provider.getBirthChart(birth),oldB=await oldProvider.getBirthChart(partner),b=await provider.getBirthChart(partner);
preserved("public birth chart",oldA,a,"public_birth_chart");
const oldReport=old("lib/astrology/normalize").buildKundliReport(birth,oldA,""),report=current("lib/astrology/normalize").buildKundliReport(birth,a,"");
preserved("Kundli normalizer",oldReport,report,"public_birth_chart");
equal(contract.calculationContractHeaders(JSON.parse(JSON.stringify(report))),{"X-Naksharix-Calculation-Contract":contract.CALCULATION_CONTRACT_VERSION},"Cached Kundli retains its declared method identity");
for(const mutation of [{provider:"mock"},{natalCoordinatesVersion:"unknown"}]){
 const bad=structuredClone(report);Object.assign(bad.calculationMeta,mutation);equal(contract.calculationContractHeaders(bad),{},"Unknown cached identity cannot inherit a header");
}
const oldHoroscope=await oldProvider.getPersonalizedPrediction(birth,"daily"),horoscope=await provider.getPersonalizedPrediction(birth,"daily");
preserved("personalized horoscope",oldHoroscope,horoscope);
equal(contract.calculationContractHeaders(JSON.parse(JSON.stringify(horoscope))),{"X-Naksharix-Calculation-Contract":contract.CALCULATION_CONTRACT_VERSION},"Cached horoscope identifies the actual nested natal method");
equal(contract.calculationContractFor(horoscope.calculationData.natalChart)?.contract,contract.calculationMethodContract,"Horoscope uses the bound natal producer");
const oldMatch=old("lib/matching/kundli-matching").buildPremiumCompatibilityReport(birth,partner,oldA,oldB,"en","method-review"),match=current("lib/matching/kundli-matching").buildPremiumCompatibilityReport(birth,partner,a,b,"en","method-review");
preserved("matching",oldMatch,match,"matching");
equal(contract.calculationContractHeaders(JSON.parse(JSON.stringify(match))),{"X-Naksharix-Calculation-Contract":contract.CALCULATION_CONTRACT_VERSION},"Cached matching requires both registered chart identities");
const day={date:"2026-11-26",latitude:28.6139,longitude:77.209,timezone:"+05:30"};
const oldDay=old("lib/astrology/premium-engine/panchang").calculatePremiumPanchang(day),panchang=current("lib/astrology/premium-engine/panchang").calculatePremiumPanchang(day);
preserved("panchang",oldDay,panchang,"panchang");
equal(contract.calculationContractHeaders(panchang),{"X-Naksharix-Calculation-Contract":contract.CALCULATION_CONTRACT_VERSION},"Public/mobile header reads actual binding");
equal(contract.calculationContractHeaders({}),{},"Unbound data receives no asserted descriptor");
preserved("premium partial assembler",old("lib/reports/premium-report-content-engine").assemblePremiumReportContent({chart:oldChart}),current("lib/reports/premium-report-content-engine").assemblePremiumReportContent({chart}),"premium_report");
const ai=await current("lib/ai/saved-chart-context").savedChartContext("review-owner","review-chart");
preserved("AI saved chart context",await old("lib/ai/saved-chart-context").savedChartContext("review-owner","review-chart"),ai,"ai_context");
equal(ai.method,contract.calculationMethodContract.natal.aiContextLabel,"AI method label comes from shared contract");
equal(await current("lib/ai/saved-chart-context").savedChartContext("wrong-owner","review-chart"),null,"AI ownership boundary unchanged");
preserved("six education editions",old("lib/kundli-education").kundliEducation,current("lib/kundli-education").kundliEducation,"education");
const businessInput={scope:"chart",requestId:"method-review",birth:{date:"1992-05-18",time:"08:15",latitude:28.6139,longitude:77.209,offsetMinutes:330}};
preserved("partner chart adapter",await old("lib/business-integrations/calculate").calculateBusinessResult(businessInput,"Review"),await current("lib/business-integrations/calculate").calculateBusinessResult(businessInput,"Review"),"business_api");
const paid=[];
const paidBirth={...birth,timezone:5.5},paidPartner={...partner,timezone:5.5};
delete paidBirth.language;delete paidPartner.language;
for(const slug of ["premium-kundli","couple-kundli","numerology-lo-shu-report"]){
 const input={slug,birth:paidBirth,extra:{confirmed:true,partner:paidPartner,partnerPermission:true,guardianPermission:true,romanName:"Asha Test",candidateNames:["Aasha Test","Asha T"]},question:"Test fixture: reflective planning.",language:"en",now:new Date(fixed)};
 const before=await old("lib/reports/automatic-report-content").assembleAutomaticPaidReport(input),after=await current("lib/reports/automatic-report-content").assembleAutomaticPaidReport(input);
 preserved(`paid ${slug}`,before,after,"premium_report");
 const request={requestId:`method-review-${slug}`,templateId:slug,customerName:birth.name,language:"en",expectedInputHash:before.content.metadata.binding.inputHash};
 const quality=current("lib/reports/report-quality"),priorQuality=old("lib/reports/report-quality");
 equal(quality.reportQualityInputHash(input),priorQuality.reportQualityInputHash(input),`${slug}: input hash`);
 equal(quality.verifyReportContent(after.content,request),priorQuality.verifyReportContent(before.content,request),`${slug}: existing QC receipt`);
 equal(after.content.metadata.binding,before.content.metadata.binding,`${slug}: exact binding and content hash`);
 paid.push({slug,binding:after.content.metadata.binding,qcReceipt:quality.verifyReportContent(after.content,request)});
}
const selection={ayana:"raman_15_degree_table",hora:"seasonal_day_night",luminary:"separate_kendra",physicalLongitudeMethod:"historical_nonlunar"};
equal(contract.describeStrengthMethod(selection).qualification,"REFERENCE_PAIR_SOURCE_ADJUDICATED","Exact reviewed profile");
for(const key of Object.keys(selection))equal(contract.describeStrengthMethod({...selection,[key]:"unreviewed_variant"}).referenceEvidence,null,`Variant cannot inherit qualification ${key}`);
const frozen=Object.freeze({value:42,nested:Object.freeze({value:7})}),frozenJson=JSON.stringify(frozen),keys=Reflect.ownKeys(frozen);
equal(contract.bindCalculationContract(frozen,"natal_chart"),frozen,"Binder returns original identity");
equal(JSON.stringify(frozen),frozenJson,"Frozen DTO bytes preserved");equal(Reflect.ownKeys(frozen),keys,"No hidden object fields or symbols");
equal(contract.calculationContractFor(structuredClone(frozen)),null,"Serialization/clone does not fabricate provenance");
assert.throws(()=>{contract.calculationMethodContract.strengthReference.rawReference.failed=0;},TypeError);assertions++;
equal(old("lib/astrology/premium-engine/activation-status").premiumEngineActivationMatrix,current("lib/astrology/premium-engine/activation-status").premiumEngineActivationMatrix,"Every existing activation flag preserved");
const result={schemaVersion:1,status:"PASS_FOCUSED_CONTRACT_AND_SERIALIZATION_PRESERVATION",executionScope:"Actual representative existing producers plus exact source restoration and adversarial evidence gate; no original194 engine rerun, PDF generation, database, network or paid call.",assertions,
 sourceRebases:rebases.size,gatePositive:1,gateNegative:mutations.length+4,dtoChecks,paid,raw:gate.raw,
 allOriginalSourceBytesRestored:true,numericSourceEdits:false,publicActivationChanged:false,privateDataUsed:false,pdfRerendered:0,
 limits:["The three representative paid branches verify exact DTO, content, input and QC receipt preservation. The earlier45 PDF bytes are neither rewritten nor newly requalified here.","Mobile receives the shared server header; this does not claim a new native application build or advanced-strength consumption.","Native fresh-report adjudication is emitted only by the existing source-bound strength diagnostic after integration."]};
if(process.env.STRENGTH_METHOD_QA_OUTPUT)fs.writeFileSync(process.env.STRENGTH_METHOD_QA_OUTPUT,JSON.stringify(result,null,2)+"\n");
console.log("STRENGTH_METHOD_CONTRACT_PASS "+JSON.stringify({assertions,sourceRebases:rebases.size,gatePositive:1,gateNegative:mutations.length+4,dtoChecks:dtoChecks.length,paidBranches:paid.length,raw:gate.raw}));
