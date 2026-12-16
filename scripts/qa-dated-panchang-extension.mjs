import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {sourceLoader} from "./qa-browser-module-loader.mjs";

const load=sourceLoader({});
const {cityPresets,panchangSelection}=load("lib/astrology/panchang-presets.ts");
const {calculatePremiumPanchang}=load("lib/astrology/premium-engine/panchang.ts");
const {datedPanchangFields,datedPanchangQuery,datedPanchangAnswers,resolveDatedPanchangQuery}=load("lib/search/dated-panchang.ts");
const {datedPanchangExtensionQualification:m}=load("lib/search/dated-panchang-extension-qualification.ts");
const {normalizeSearchTerm,readSearchQuery}=load("lib/search/public-search.ts");
const cityKey=process.argv[2],city=cityPresets[cityKey];
assert.ok(city);
assert.deepEqual(m.years,[2026,2029,2030,2031,2032]);
assert.equal(m.complete,true);assert.equal(m.previewOnly,true);
assert.equal(m.nativeApproved,false);assert.equal(m.productionApproved,false);
assert.equal(m.fieldCount,14);assert.equal(datedPanchangFields.length,14);
assert.equal(Object.keys(m.groups).length,25);
assert.equal(Object.values(m.groups).reduce((s,g)=>s+g.accepted,0),127200);
assert.equal(Object.values(m.groups).reduce((s,g)=>s+g.held,0),620);
for(const d of ["2025-12-31","2033-01-01","2029-02-29","2032-02-30","2026-13-01"]){
 assert.equal(resolveDatedPanchangQuery(datedPanchangQuery("Panchang",cityKey,d),"en",true),undefined,d);
}
let accepted=0,held=0,calculated=0;
const all=new Set();
for(const year of m.years){
 const g=m.groups[cityKey+"-"+year];assert.ok(g);
 const start=Date.UTC(year,0,1),days=(Date.UTC(year+1,0,1)-start)/86400000;
 assert.equal(g.days,days);assert.equal(g.cityKey,cityKey);assert.equal(g.year,year);
 const mask=Buffer.from(g.mask,"base64"),h=createHash("sha256"),vh=createHash("sha256");
 assert.equal(mask.length,Math.ceil(days*14/8));
 for(let i=days*14;i<mask.length*8;i++)assert.equal(mask[i>>3]&(1<<(i&7)),0);
 let a=0,n=0;
 for(let i=0;i<days;i++){
  const date=new Date(start+i*86400000).toISOString().slice(0,10);
  const selected=panchangSelection({city:cityKey,date});
  assert.equal(selected.selectedCity,cityKey);assert.equal(selected.selectedDate,date);
  const v=calculatePremiumPanchang({date,latitude:city.latitude,longitude:city.longitude,timezone:city.timezone,place:city.label,includeLunarTransitions:true});
  assert.equal(v.date,date);assert.equal(v.location,city.label);assert.equal(v.timezone,city.timezone);
  assert.equal(v.metadata.verified,false);assert.equal(v.metadata.externalVerification,false);calculated++;
  vh.update(JSON.stringify({date,values:datedPanchangFields.map(([,field])=>field===null?true:v[field])})+"\n");
  for(let j=0;j<14;j++){
   const [label,field]=datedPanchangFields[j],query=datedPanchangQuery(label,cityKey,date),normalized=normalizeSearchTerm(query);
   assert.equal(readSearchQuery(query),query);assert.ok(!all.has(normalized));all.add(normalized);
   assert.deepEqual(datedPanchangAnswers(query,"en",false),[]);assert.deepEqual(datedPanchangAnswers(query,"hi",true),[]);
   const bit=i*14+j,available=field===null||(typeof v[field]==="string"&&!!v[field].trim());
   assert.equal(!!(mask[bit>>3]&(1<<(bit&7))),available,query);
   const result=datedPanchangAnswers(query,"en",true);
   if(!available){assert.equal(v[field],null);assert.deepEqual(result,[]);n++;continue;}
   assert.equal(result.length,1,query);const x=result[0],href="/panchang?"+new URLSearchParams({city:cityKey,date}).toString();
   assert.equal(x.cityKey,cityKey);assert.equal(x.date,date);assert.equal(x.field,field);assert.equal(x.locale,"en");assert.equal(x.path,"/panchang");assert.equal(x.href,href);
   h.update(JSON.stringify({locale:"en",query,normalized,cityKey,date,label,field,href})+"\n");a++;
  }
 }
 assert.equal(a,g.accepted);assert.equal(n,g.held);assert.equal(h.digest("hex"),g.rowsSha256);assert.equal(vh.digest("hex"),g.valuesSha256);accepted+=a;held+=n;
}
assert.equal(calculated,1826);assert.equal(accepted,25440);assert.equal(held,124);assert.equal(all.size,25564);
console.log("DATED_PANCHANG_EXTENSION_RUNTIME_PASS "+JSON.stringify({city:cityKey,calculated,accepted,held,all:all.size,originalToleranceAndGatesPreserved:true,previewOnly:true,productionCalls:0}));
