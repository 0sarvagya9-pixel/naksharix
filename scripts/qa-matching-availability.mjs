import assert from "node:assert/strict";
import path from "node:path";
import {createRequire} from "node:module";
import {sourceLoader,compileSource,resolveSource} from "./qa-browser-module-loader.mjs";

const require=createRequire(import.meta.url),React=require("react"),{renderToStaticMarkup}=require("react-dom/server");
const paidMode=process.argv.includes("--paid");
globalThis.React=React;
const load=sourceLoader({"server-only":{}});
const {buildPremiumCompatibilityReport:build,validateAshtakootFactors}=load("lib/matching/kundli-matching.ts");
const {qualifyBusinessMatchingFactors}=load("lib/business-integrations/contract.ts");
const {editorialDoshaPresentation}=load("lib/reports/editorial-display.ts");
const {buildKundliMatchPrompt}=load("lib/ai/prompts/kundli-match.ts");
const {matchCacheKey}=load("lib/report-hash.ts");
const {t}=load("lib/i18n.ts"),{safeTranslation}=load("lib/i18n-safe-overrides.ts");
const person={name:"Synthetic matching fixture",birthPlace:"Synthetic input"};
const chart=(sign="Aries",nakshatra="Ashwini",degree=10,houses=[3,5,6])=>({
  profile:{name:person.name},avakhada:{moonSign:sign,nakshatra},planetPositions:[{planet:"Moon",sign,degree}],
  doshaAnalysis:{manglik:{marsHouseFromLagna:houses[0],marsHouseFromMoon:houses[1],marsHouseFromVenus:houses[2]}},
  manglikDosha:{present:houses.some(h=>[1,2,4,7,8,12].includes(h)),summary:"Synthetic complete reference houses",remedies:[]}
});
const pair=()=>[chart(),chart("Virgo","Hasta",20,[1,3,5])];
const run=(a,b,language)=>build(person,person,a,b,language,"synthetic-matching-availability");
const factor=(report,key)=>report.gunaMilan.ashtakoot.find(f=>f.kootKey===key);
const unavailable={en:"Not available",hi:"उपलब्ध नहीं",hinglish:"Available nahi hai"};
const editorialUnavailable={...unavailable,hinglish:"Available nahi"};
const incomplete={en:"Required chart data is incomplete",hi:"आवश्यक कुंडली डेटा अधूरा है",hinglish:"Zaroori chart data adhoora hai"};
let engineCases=0,renderedViews=0,pdfRefusals=0,paidRefusals=0;

function assertUnknownTotal(report,language){
  assert.equal(report.gunaMilan.available,false);
  assert.equal(report.gunaMilan.totalScore,null);
  assert.equal(report.gunaMilan.percentage,null);
  assert.ok(report.gunaMilan.verdict.includes(incomplete[language]));
  assert.ok(report.aiSummary.includes(incomplete[language]));
  assert.ok(Object.values(report.compatibility).every(v=>v===null));
  assert.doesNotMatch(report.concerns.join(" "),/below 18|18 से कम|18 se kam|Total guna is average|कुल गुण औसत|Total guna average/i);
  assert.equal(qualifyBusinessMatchingFactors(report.gunaMilan.ashtakoot,report.gunaMilan.totalScore),null);
  assert.equal(validateAshtakootFactors(report.gunaMilan.ashtakoot).ok,false);
}
function assertUnknownManglik(report,side,language){
  assert.equal(report.manglikComparison.available,false);
  assert.equal(report.manglikComparison.compatible,null);
  assert.equal(report.doshaAnalysis[side+"Manglik"].available,false);
  assert.equal(report.doshaAnalysis[side+"Manglik"].present,null);
  assert.equal(report.compatibility.physical,null);
  assert.equal(report.compatibility.longTerm,null);
  assert.ok(report.gunaMilan.verdict.includes(incomplete[language]));
  assert.ok(report.aiSummary.includes(incomplete[language]));
  assert.doesNotMatch([...report.strengths,...report.concerns,report.manglikComparison.note].join(" "),/Manglik levels.*(?:balanced|differ)|Manglik levels.*(?:alag|different)|मांगलिक स्तर (?:संतुलित|अलग)/i);
  assert.equal(editorialDoshaPresentation(report.doshaAnalysis[side+"Manglik"],language,"manglik").title,editorialUnavailable[language]);
}

// Read-only SSR access to the actual private view functions. Only an export is
// appended to their compiled module; no function body or UI result is stubbed.
let activeLanguage="en";
const overrides={"server-only":{},"@/components/language-provider":{useLanguage:()=>({locale:activeLanguage,apiLocale:activeLanguage,tr:key=>safeTranslation(activeLanguage,key,t(activeLanguage,key))})},
    "@/components/location-autocomplete":{LocationAutocomplete:()=>null},"@/lib/security/csrf":{secureFetch:()=>{throw Error("UNEXPECTED_NETWORK");}}};
const localLoad=sourceLoader(overrides);
function view(file){
  const viewModule={exports:{}},absolute=path.resolve(file);
  const localRequire=name=>Object.hasOwn(overrides,name)?overrides[name]:(name.startsWith("@/")||name.startsWith("."))?localLoad(resolveSource(name,absolute)):require(name);
  new Function("require","module","exports",compileSource(absolute)+"\nexports.CheckedMatchResultView=MatchResultView;")(localRequire,viewModule,viewModule.exports);
  return viewModule.exports.CheckedMatchResultView;
}
const MainView=paidMode?null:view("components/matchmaking-form.tsx"),FocusedView=paidMode?null:view("components/focused-calculator-content.tsx");

if(!paidMode)for(const language of ["en","hi","hinglish"]){
  activeLanguage=language;
  const [a,b]=pair(),complete=run(a,b,language);
  assert.equal(complete.gunaMilan.available,true);
  assert.equal(complete.gunaMilan.totalScore,10.5);
  assert.deepEqual(complete.gunaMilan.ashtakoot.map(f=>f.score),[0,1,1.5,0,2,6,0,0]);
  assert.equal(complete.manglikComparison.compatible,true);
  assert.equal(complete.doshaAnalysis.nadiDosh.present,true);
  assert.equal(complete.doshaAnalysis.bhakootDosh.present,true);
  assert.ok(Object.values(complete.compatibility).every(Number.isFinite));
  assert.ok(qualifyBusinessMatchingFactors(complete.gunaMilan.ashtakoot,10.5));
  engineCases++;
  const strong=run(chart("Taurus","Rohini",10,[1,2,4]),chart("Taurus","Rohini",10),language);
  assert.equal(strong.gunaMilan.totalScore,28);
  assert.equal(strong.manglikComparison.available,true);
  assert.equal(strong.manglikComparison.compatible,false);
  engineCases++;

  const allMissing=chart();allMissing.avakhada={};allMissing.planetPositions=[];allMissing.doshaAnalysis={};delete allMissing.manglikDosha;
  const unknown=run(allMissing,allMissing,language);
  assertUnknownTotal(unknown,language);assertUnknownManglik(unknown,"bride",language);
  for(const key of ["nadi","bhakoot"]){
    const f=factor(unknown,key);assert.equal(f.available,false);assert.equal(f.score,null);assert.equal(f.status,"unavailable");
    assert.equal(unknown.doshaAnalysis[key+"Dosh"].available,false);assert.equal(unknown.doshaAnalysis[key+"Dosh"].present,null);
    assert.equal(editorialDoshaPresentation(unknown.doshaAnalysis[key+"Dosh"],language,"factor").title,editorialUnavailable[language]);
  }
  engineCases++;
  for(const key of ["nakshatra","moonSign"]){
    const missing=chart();delete missing.avakhada[key];const report=run(missing,b,language);assertUnknownTotal(report,language);
    assert.equal(report.doshaAnalysis[key==="nakshatra"?"nadiDosh":"bhakootDosh"].present,null);engineCases++;
  }
  for(const [sign,nakshatra,groups] of [["Sagittarius","Mula",["Manav","Chatushpada"]],["Capricorn","Shravana",["Chatushpada","Jalachara"]]]){
    for(const degree of [0,14.999,15,29.999]){
      const report=run(chart(sign,nakshatra,degree),b,language);
      assert.equal(factor(report,"vashya").brideKey,groups[degree<15?0:1]);assert.equal(report.gunaMilan.available,true);engineCases++;
    }
    for(const degree of [undefined,null,NaN,Infinity,-Infinity,-.001,30,"15"]){
      const missing=chart(sign,nakshatra);missing.planetPositions[0].degree=degree;
      const report=run(missing,b,language);assertUnknownTotal(report,language);assert.equal(factor(report,"vashya").score,null);engineCases++;
    }
    const noMoon=chart(sign,nakshatra);noMoon.planetPositions=[];assertUnknownTotal(run(a,noMoon,language),language);engineCases++;
  }
  // Degree is unnecessary for an unsplit sign; do not remove valid results.
  const unsplit=chart();delete unsplit.planetPositions[0].degree;
  assert.equal(run(unsplit,b,language).gunaMilan.totalScore,10.5);engineCases++;
  const referenceKeys=["marsHouseFromLagna","marsHouseFromMoon","marsHouseFromVenus"];
  for(const key of referenceKeys)for(const invalid of [undefined,null,NaN,Infinity,-Infinity,0,13,1.5,"3"]){
    const invalidChart=chart();invalidChart.doshaAnalysis.manglik[key]=invalid;
    const report=run(invalidChart,b,language);assertUnknownManglik(report,"bride",language);
    assert.equal(report.gunaMilan.totalScore,10.5,"Complete eight-factor score remains independent of missing Manglik evidence.");engineCases++;
  }
  for(const kind of ["none","summary_only","two_houses","explicit_unavailable","summary_unavailable"]){
    const missing=chart();
    if(kind==="none"){missing.doshaAnalysis={};delete missing.manglikDosha;}
    if(kind==="summary_only")missing.doshaAnalysis={};
    if(kind==="two_houses")delete missing.doshaAnalysis.manglik.marsHouseFromVenus;
    if(kind==="explicit_unavailable")missing.doshaAnalysis.manglik.available=false;
    if(kind==="summary_unavailable")missing.manglikDosha.available=false;
    assertUnknownManglik(run(a,missing,language),"groom",language);engineCases++;
  }

  const html=renderToStaticMarkup(React.createElement(MainView,{result:unknown}));
  assert.ok(html.includes(unavailable[language]));assert.ok(html.includes(incomplete[language]));
  assert.doesNotMatch(html,/>0\s*\/\s*36<|>0%<|>null\b|>NaN\b|>undefined\b|Total guna is below 18|कुल गुण 18 से कम|Total guna 18 se kam/);renderedViews++;
  for(const kind of ["guna-milan","nadi-dosha","bhakoot","marriage-suitability"]){
    const focused=renderToStaticMarkup(React.createElement(FocusedView,{kind,result:unknown,locale:language}));
    assert.ok(focused.includes(unavailable[language]));
    assert.doesNotMatch(focused,/null\s*\/|undefined\s*\/|>0\s*\/\s*36<|>0%<|Detailed Review Needed|गहरी समीक्षा आवश्यक/);renderedViews++;
  }
  const completeHtml=renderToStaticMarkup(React.createElement(MainView,{result:complete}));
  assert.match(completeHtml,/10\.5\s*\/\s*36/);assert.match(completeHtml,/29%/);renderedViews++;
  assert.match(buildKundliMatchPrompt(unknown,language).user,/Null scores.*mean unavailable/);
}

// Exercise the actual PDF preflight before its asset/font seam. This does not
// claim a full PDF build, raster check or font coverage.
if(!paidMode){
const pdfLoad=sourceLoader({"server-only":{},"@/lib/pdf/multiscript-text":{createMultiscriptText:async()=>{throw Error("VALID_INPUT_REACHED_RENDERER");}}});
const {renderEditorialReport}=pdfLoad("lib/reports/editorial-pdf.ts");
const good=run(...pair(),"en");
for(const mutate of [r=>r.totalScore=null,r=>r.available=false,r=>r.ashtakoot[0].score=null,r=>r.ashtakoot[0].score=NaN,r=>r.ashtakoot[0].available=false]){
  const guna=structuredClone(good.gunaMilan);mutate(guna);
  await assert.rejects(()=>renderEditorialReport({}, {sections:[{key:"guna",data:guna}]},{language:"en"},{}),/REPORT_EDITORIAL_MATCH_FACTORS_INCOMPLETE/);pdfRefusals++;
}
await assert.rejects(()=>renderEditorialReport({}, {sections:[{key:"guna",data:good.gunaMilan}]},{language:"en"},{}),/VALID_INPUT_REACHED_RENDERER/);
}

// Paid generation must refuse a missing factor or partial Manglik assessment.
// The synthetic provider supplies otherwise real locally computed chart data;
// no delivery, purchase, database or network operation is invoked.
if(paidMode){
const {calculateOwnEngineBirthChart}=load("lib/astrology/own-engine/index.ts");
const {enrichBirthChartWithCoreCalculations}=load("lib/astrology/core-calculations.ts");
const birth={name:"Synthetic Primary",gender:"female",dateOfBirth:"1992-05-18",timeOfBirth:"08:15",birthPlace:"Delhi, India",latitude:28.6139,longitude:77.209,timezone:5.5};
const partner={...birth,name:"Synthetic Partner",gender:"male",dateOfBirth:"1991-11-23",timeOfBirth:"17:20",birthPlace:"Mumbai, India",latitude:19.076,longitude:72.8777};
const sourceBirth={...birth,timezone:"5.5",language:"en"};
const baseChart=enrichBirthChartWithCoreCalculations(calculateOwnEngineBirthChart(sourceBirth),sourceBirth,new Date("2026-12-04T00:00:00Z"));
let mutatePaid=()=>{};
const paidLoad=sourceLoader({"server-only":{},"@/lib/astrology/provider":{getActiveAstrologyProviderName:()=>"own_engine",getAstrologyProvider:()=>({getBirthChart:async()=>{const value=structuredClone(baseChart);mutatePaid(value);return value;}})}});
const {assembleAutomaticPaidReport}=paidLoad("lib/reports/automatic-report-content.ts");
const paidInput={slug:"couple-kundli",birth,extra:{confirmed:true,partner,partnerPermission:true},question:"Synthetic Guna score check",language:"en",now:new Date("2026-12-04T00:00:00Z")};
mutatePaid=value=>{delete value.avakhada.nakshatra;};
await assert.rejects(()=>assembleAutomaticPaidReport(paidInput),/REPORT_MATCH_FACTORS_INCOMPLETE/);paidRefusals++;
mutatePaid=value=>{delete value.doshaAnalysis.manglik.marsHouseFromVenus;};
await assert.rejects(()=>assembleAutomaticPaidReport(paidInput),/REPORT_MATCH_MANGLIK_INCOMPLETE/);paidRefusals++;
mutatePaid=()=>{};
const paid=await assembleAutomaticPaidReport(paidInput);
const paidGuna=paid.content.sections.find(s=>s.key==="guna").data;
assert.equal(Object.hasOwn(paidGuna,"available"),false,"Complete paid content preserves its established QC-bound shape.");
assert.equal(paidGuna.maxScore,36);
assert.equal(paidGuna.ashtakoot.length,8);
assert.ok(Number.isFinite(paidGuna.totalScore)&&paidGuna.ashtakoot.every(f=>f.available===true&&Number.isFinite(f.score)));
}

assert.match(matchCacheKey("synthetic-a","synthetic-b","en"),/^match:v2:/,"Old cached unavailable reports cannot bypass the new contract.");
console.log("MATCHING_AVAILABILITY_PASS",JSON.stringify({mode:paidMode?"paid":"core_and_rendering",engineCases,renderedViews,languages:paidMode?["en"]:["en","hi","hinglish"],pdfRefusals,paidRefusals,completePaidControl:paidMode,
  scope:"Unavailable-input propagation, actual SSR and paid/PDF refusal guards. Not new astrological method certification or public activation."}));
