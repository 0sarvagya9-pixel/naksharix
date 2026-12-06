/** Independent integration qualification of the exact existing report methods.
 * Uses the previously approved fictional 3-profile x 15-SKU x 3-language matrix.
 * No raw strength parity waiver, native/practitioner approval, or production access.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { sourceLoader } from "./qa-browser-module-loader.mjs";
process.env.NODE_ENV="test";
process.env.ASTROLOGY_PROVIDER="own_engine";
process.env.NEXT_PUBLIC_APP_URL="http://localhost:3000";
globalThis.fetch=async()=>{throw Error("NETWORK_FORBIDDEN_IN_REPORT_METHOD_QA");};
const load=sourceLoader({"server-only":{}});
const {AUTO_REPORT_SLUGS,checkNewReportInputs}=load("lib/reports/automatic-report-input.ts");
const {reportIntakeScope}=load("lib/reports/public-intake.ts");
const {assembleAutomaticPaidReport}=load("lib/reports/automatic-report-content.ts");
const {verifyReportContent,reportQualityInputHash}=load("lib/reports/report-quality.ts");
const {getManualReport}=load("lib/manual-catalogue.ts");
const {calculationMethodContract,calculationContractFor,calculationContractHeaders,CALCULATION_CONTRACT_VERSION}=load("lib/astrology/calculation-contract.ts");
const {premiumEngineActivationMatrix}=load("lib/astrology/premium-engine/activation-status.ts");
const canonical=x=>JSON.stringify(x,(_k,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0)):v);
const sha=x=>createHash("sha256").update(x).digest("hex");
const equal=(a,b,message)=>{assert.deepEqual(a,b,message);checks++;};
const ok=(x,message)=>{assert.ok(x,message);checks++;};
let checks=0;
const profiles = [
  {name:"Asha Mehra",gender:"female",dateOfBirth:"1992-05-18",timeOfBirth:"08:15",birthPlace:"Delhi, India",latitude:28.6139,longitude:77.209,timezone:5.5},
  {name:"Robin Ellis",gender:"male",dateOfBirth:"1987-07-05",timeOfBirth:"14:40",birthPlace:"London, United Kingdom",latitude:51.5074,longitude:-0.1278,timezone:1},
  {name:"Meera Shah",gender:"female",dateOfBirth:"1998-12-21",timeOfBirth:"22:55",birthPlace:"Kathmandu, Nepal",latitude:27.7172,longitude:85.324,timezone:5.75}
];
const zones = ["Asia/Kolkata","Europe/London","Asia/Kathmandu"];
const questions = [
  {en:"What can I learn about balancing family responsibilities?",hi:"पारिवारिक जिम्मेदारियों में संतुलन कैसे रखूँ?",hinglish:"Family responsibilities mein balance kaise rakhoon?"},
  {en:"Which habits can help me reflect on my career?",hi:"अपने करियर पर विचार करने के लिए कौन सी आदतें अपनाऊँ?",hinglish:"Career par sochne ke liye kaunsi habits apnaoon?"},
  {en:"How can I track progress in my studies?",hi:"अपनी पढ़ाई की प्रगति कैसे देखूँ?",hinglish:"Apni padhai ki progress kaise track karoon?"}
];

const now=new Date("2026-11-26T12:00:00Z");
const source=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
const reportCommit="aa31c095f4c6fafcc44af81625df3371207ed15c";
const rows=[],failures=[],birthSignatures=new Map(),productHashes=new Map(),negativeCases=[];
equal(AUTO_REPORT_SLUGS.length,15,"Original 15-SKU scope");
equal(new Set(AUTO_REPORT_SLUGS).size,15,"No duplicate SKU");
equal(calculationMethodContract.strengthReference.rawReference,{compared:194,passed:144,failed:50,toleranceVirupas:.25,status:"BLOCKED"},"Original raw numerical evidence remains blocked");
equal(calculationMethodContract.strengthReference.publicEnabled,false,"No advanced strength activation");
equal(calculationMethodContract.strengthReference.expertCertified,false,"No expert certification");
for(const name of ["shadbala","shadbala_partial","ashtakvarga","transit","varga"]){
  equal(premiumEngineActivationMatrix[name].publicEnabled,false,name+" release gate");
  equal(premiumEngineActivationMatrix[name].sitemapEligible,false,name+" indexing gate");
}
const transitSlugs=new Set(["sade-sati-report","yearly-horoscope-report","transit-report","rahu-ketu-report","jupiter-transit-report"]);
const titles=new Set();
for(const [index,profile] of profiles.entries())for(const language of ["en","hi","hinglish"])for(const slug of AUTO_REPORT_SLUGS){
  const row={profile:index+1,language,slug};
  try{
    const scope=reportIntakeScope(slug);
    const birth=scope.dateNameOnly?{name:profile.name,dateOfBirth:profile.dateOfBirth}:scope.babyName?{...profile,dateOfBirth:["2026-11-03","2026-09-14","2026-08-22"][index]}:profile;
    const extra={confirmed:true};
    if(!scope.dateNameOnly)extra.birthZone=zones[index];
    if(scope.babyName)extra.guardianPermission=true;
    if(scope.romanName)extra.romanName=profile.name;
    if(scope.candidateNames)extra.candidateNames=[["Aasha Mehra","Asha Mira"],["Robyn Ellis","Robin Ellise"],["Mira Shah","Meera Shaah"]][index];
    if(scope.couple){extra.partner=profiles[(index+1)%profiles.length];extra.partnerPermission=true;extra.partnerZone=zones[(index+1)%profiles.length];}
    const question=scope.babyName?{en:"Which proposed name matches the traditional birth syllable?",hi:"कौन सा प्रस्तावित नाम पारंपरिक जन्म ध्वनि से मेल खाता है?",hinglish:"Kaunsa proposed naam traditional janm sound se match karta hai?"}[language]:questions[index][language];
    const checked=checkNewReportInputs(slug,birth,extra);
    ok(checked.ok,"Strict intake for declared product");
    const input={slug,birth,extra,question,language,now};
    const output=await assembleAutomaticPaidReport(input),{content,title}=output;
    const binding=calculationContractFor(output),metadata=content.metadata,method=metadata.binding;
    equal(binding?.consumer,"premium_report","Actual producer sidecar");
    equal(binding?.version,CALCULATION_CONTRACT_VERSION,"Exact contract identity");
    equal(binding?.contract,calculationMethodContract,"Shared reviewed descriptor");
    equal(binding?.strengthSelection,null,"Report does not inherit advanced strength proof");
    equal(calculationContractHeaders(output),{"X-Naksharix-Calculation-Contract":CALCULATION_CONTRACT_VERSION},"Actual method identity");
    equal(calculationContractFor(JSON.parse(JSON.stringify(output))),null,"Serialization cannot manufacture provenance");
    equal(metadata.verified,false,"No independent numerical claim");
    equal(metadata.premiumComplete,false,"No full commercial quality claim");
    equal(metadata.reportCompleteness,"partial_internal","Partial internal method retained");
    equal(title,getManualReport(slug).name[language],"Exact product/localized title");
    const expected=sha(canonical({slug,birth:checked.birth,extra:checked.extra,question:question.trim(),language}));
    equal(reportQualityInputHash({...input,birth:checked.birth,extra:checked.extra}),expected,"Independent normalized-input hash");
    equal(method.inputHash,expected,"Input binding");
    equal(method.contentHash,sha(canonical(content.sections)),"Independent section digest");
    equal(method.asOfUtc,now.toISOString(),"Exact calculation instant");
    equal(method.slug,slug,"SKU binding");
    equal(method.language,language,"Locale binding");
    equal(method.calculationMethod,scope.dateNameOnly?(slug==="name-correction-report"?"date-name-pythagorean-chaldean-calendar-v1":"date-name-pythagorean-calendar-v1"):(transitSlugs.has(slug)?"naksharix-own-lahiri-moon-v2-transit-noon-v3":"naksharix-own-lahiri-moon-v2-whole-sign-v1"),"Product-specific calculation method");
    const sectionMap=new Map(content.sections.map(s=>[s.key,s]));
    const request={requestId:"s2-method-"+[index+1,language,slug].join("-"),templateId:slug,customerName:profile.name,language,expectedInputHash:expected};
    const receipt=verifyReportContent(content,request);
    ok(/^naksharix-royal-qc-v1-[a-f0-9]{64}$/.test(receipt),"Actual QC receipt");
    equal(sectionMap.size,content.sections.length,"No repeated sections");
    const data=sectionMap.get("birth").data;
    equal(data.name,profile.name,"Customer identity");
    equal(data.dateOfBirth,birth.dateOfBirth,"Civil date identity");
    equal(data.generatedOn,now.toISOString().slice(0,10),"As-of date");
    equal(sectionMap.get("your-question").data.submittedQuestion,question.trim(),"Actual submitted question retained");
    ok(Boolean(sectionMap.get("trust")?.data),"Trust boundary is present");
    if(scope.dateNameOnly){
      equal(data.calculationBasis,"date_name_only","Name/date-only method");
      for(const key of ["timeOfBirth","birthPlace","latitude","longitude","utcBirthInstant","ascendant","moonSign"]){
        ok(!Object.hasOwn(data,key),"No chart inputs in date/name output");
      }
    }else{
      const independentUtc=new Date(Date.parse(birth.dateOfBirth+"T"+birth.timeOfBirth+":00Z")-Math.round(birth.timezone*3600000)).toISOString();
      equal(data.utcBirthInstant,independentUtc,"Independent civil-to-UTC arithmetic");
      equal(data.latitude,birth.latitude,"Latitude retained");
      equal(data.longitude,birth.longitude,"Longitude retained");
      equal(data.utcOffsetAtBirth,String(birth.timezone),"Exact serialized offset");
      equal(Number(data.utcOffsetAtBirth),birth.timezone,"Numerical birth offset retained");
      equal(data.ayanamsa,"Lahiri","Declared frame");
      equal(data.houseSystem,"Whole sign","Declared houses");
      for(const field of ["ascendant","moonSign","sunSign","nakshatra"]){ok(typeof data[field]==="string"&&data[field].length>0,"Calculated birth fact "+field);}
      const common={instant:data.utcBirthInstant,ascendant:data.ascendant,moon:data.moonSign,sun:data.sunSign,nakshatra:data.nakshatra,pada:data.pada,ayanamsa:data.ayanamsaDegree};
      const key=[index+1,scope.babyName?"baby":"adult"].join(":");
      if(birthSignatures.has(key))equal(common,birthSignatures.get(key),"Cross-product and cross-locale natal facts identical");
      else birthSignatures.set(key,common);
      if(transitSlugs.has(slug)){equal(data.transitTimeBasis,"civil_noon","Named civil-noon snapshot");equal(data.transitTimezone,zones[index],"Exact recorded birth zone retained");}
    }
    // The QC checker must refuse wrong SKU, language, private input, or changed sections for every actual output.
    for(const patch of [{templateId:"invalid-product"},{language:language==="en"?"hi":"en"},{expectedInputHash:"0".repeat(64)}]){
      assert.throws(()=>verifyReportContent(content,{...request,...patch}));checks++;negativeCases.push("binding");
    }
    const changed=structuredClone(content);changed.sections[0].title+=" altered fixture";
    assert.throws(()=>verifyReportContent(changed,request));checks++;negativeCases.push("content");
    const key=[slug,language].join(":");
    const values=productHashes.get(key)??new Set();ok(!values.has(method.inputHash),"Distinct reference inputs");values.add(method.inputHash);productHashes.set(key,values);
    rows.push({...row,status:"pass",method:method.calculationMethod,inputSha256:method.inputHash,contentSha256:method.contentHash,qcReceiptSha256:sha(receipt),sections:content.sections.map(s=>s.key)});
  }catch(e){failures.push({...row,status:"fail",reason:String(e.message).slice(0,350)});}
}
equal(new Set([...rows,...failures].map(r=>[r.profile,r.language,r.slug].join(":"))).size,135,"No missing/duplicated matrix cell");
const result={status:failures.length?"FAIL":"PASS_SCOPED_15_REPORT_METHOD_AND_INPUT_BINDING",sourceCommit:reportCommit,qaCommit:source,rows:rows.length,expected:135,failed:failures.length,assertions:checks,negativeCases:negativeCases.length,rawStrength:calculationMethodContract.strengthReference.rawReference,publicAdvancedActivation:false,nativeApprovals:0,practitionerApprovals:0,liveDeliveryApprovals:0,releaseAuthorized:false,failures,records:rows};
writeFileSync(process.env.S2_REPORT_METHOD_EVIDENCE||"report-method-evidence.json",JSON.stringify(result,null,2)+"\n");
console.log(JSON.stringify({...result,records:undefined}));
assert.equal(rows.length,135,"Every original matrix cell must pass");
assert.equal(negativeCases.length,540,"All matrix negative cases must be exercised");
