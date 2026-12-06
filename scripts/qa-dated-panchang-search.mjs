import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {sourceLoader} from "./qa-browser-module-loader.mjs";

const load=sourceLoader({});
const {cityPresets,panchangSelection}=load("lib/astrology/panchang-presets.ts");
const {calculatePremiumPanchang}=load("lib/astrology/premium-engine/panchang.ts");
const {datedPanchangFields,datedPanchangQuery,resolveDatedPanchangQuery,datedPanchangAnswers}=load("lib/search/dated-panchang.ts");
const {normalizeSearchTerm,readSearchQuery}=load("lib/search/public-search.ts");
const cityKey=process.argv[2];
assert.ok(Object.hasOwn(cityPresets,cityKey));
assert.deepEqual(Object.keys(cityPresets).sort(),["delhi","london","mumbai","newyork","sydney"]);
assert.equal(datedPanchangFields.length,14);
const city=cityPresets[cityKey];
const page=readFileSync("app/panchang/page.tsx","utf8"),search=readFileSync("app/search/page.tsx","utf8");
assert.ok(page.includes("includeLunarTransitions: true"));
for(const [label,field] of datedPanchangFields){
  if(field) assert.match(page,new RegExp('\\["'+label+'",\\s*(?:\x60\\$\\{)?panchang\\.'+field+'\\b'),label);
}
assert.ok(search.includes("...datedPanchangAnswers(query, searchLanguage, previewEnabled)"));
assert.ok(search.includes("robots: { index: false, follow: true }"));
assert.ok(search.includes("href={passage.href}"));
const sample=datedPanchangQuery("Panchang",cityKey,"2028-02-29");
for(const q of [
  sample.replace("2028-02-29","2027-02-29"),
  sample.replace("2028-02-29","2028-02-30"),
  sample.replace("2028-02-29","1799-01-01"),
  sample.replace("2028-02-29","2026-12-31"),
  sample.replace("2028-02-29","2029-01-01"),
  sample.replace("2028-02-29","2200-01-01"),
  sample.replace("2028-02-29","2028/02/29"),
  sample.replace("2028-02-29","2028-02-29T12:00"),
  sample.replace(city.label.split(",")[0],"Unverified city"),
  sample+" guaranteed",
  "not "+sample,
  "Yoga in Delhi on 2028-02-29",
  "Panchang booking in Delhi on 2028-02-29",
  "Panchang in constructor on 2028-02-29",
  "Panchang in __proto__ on 2028-02-29"
]){
  assert.equal(resolveDatedPanchangQuery(q,"en",true),undefined,q);
}
assert.equal(resolveDatedPanchangQuery(sample,"en",false),undefined);
assert.equal(resolveDatedPanchangQuery(sample,"hi",true),undefined);
const seen=new Set(),hash=createHash("sha256");
const start=Date.UTC(2027,0,1),end=Date.UTC(2029,0,1);
const dayCount=(end-start)/86400000;
assert.equal(dayCount,731);
const mask=Buffer.alloc(Math.ceil(dayCount*datedPanchangFields.length/8));
let calculated=0,heldUnavailable=0,accepted=0;
for(let i=0;i<dayCount;i++){
  const date=new Date(start+i*86400000).toISOString().slice(0,10);
  const selected=panchangSelection({city:cityKey,date});
  assert.equal(selected.selectedCity,cityKey);assert.equal(selected.selectedDate,date);
  // Use the actual destination's method and settings, including transitions.
  // No provider/network/production data calls.
  const value=calculatePremiumPanchang({date,latitude:city.latitude,longitude:city.longitude,timezone:city.timezone,place:city.label,includeLunarTransitions:true});
  assert.equal(value.date,date);assert.equal(value.location,city.label);
  assert.equal(value.timezone,city.timezone);
  assert.equal(value.metadata.verified,false);assert.equal(value.metadata.externalVerification,false);
  calculated++;
  for(let j=0;j<datedPanchangFields.length;j++){
    const [label,field]=datedPanchangFields[j];
    const query=datedPanchangQuery(label,cityKey,date);
    assert.equal(readSearchQuery(query),query);
    const normalized=normalizeSearchTerm(query);
    assert.ok(!seen.has(normalized));seen.add(normalized);
    assert.deepEqual(datedPanchangAnswers(query,"en",false),[]);
    const matches=datedPanchangAnswers(query,"en",true);
    if(field!==null && (typeof value[field]!=="string" || !value[field].trim())){
      assert.equal(value[field],null,"Unrecognized missing field");
      assert.deepEqual(matches,[],query+" must remain held");
      heldUnavailable++;continue;
    }
    assert.equal(matches.length,1,query);
    const [actual]=matches;
    assert.equal(actual.field,field);
    assert.equal(actual.date,date);assert.equal(actual.cityKey,cityKey);
    assert.equal(actual.locale,"en");
    assert.equal(actual.path,"/panchang");
    assert.equal(actual.href,"/panchang?"+new URLSearchParams({city:cityKey,date}).toString());

    const bit=i*datedPanchangFields.length+j;
    mask[bit>>3]|=1<<(bit&7);
    const record={locale:"en",query,normalized,cityKey,date,label,field,href:actual.href};
    hash.update(JSON.stringify(record)+"\n");
    accepted++;
  }
}
assert.equal(calculated,731);
assert.equal(seen.size,10234);
assert.equal(accepted+heldUnavailable,10234);
console.log("DATED_PANCHANG_CANDIDATES "+JSON.stringify({
  status:"PASS_EXACT_SOURCE_DATED_NAVIGATION_AND_FIELD_AVAILABILITY",
  sourceCommit:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),
  cityKey,city:city.label,dateStart:"2027-01-01",dateEnd:"2028-12-31",
  fields:datedPanchangFields,calculated,accepted,heldUnavailable,
  distinctQueries:seen.size,acceptedMaskB64:mask.toString("base64"),
  acceptedRowsSha256:hash.digest("hex"),
  previewOnly:true,nativeApproved:false,searchVolumeVerified:false,
  productionApproved:false,paidProviderCalls:0
}));
