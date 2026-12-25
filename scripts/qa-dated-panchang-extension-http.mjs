import assert from "node:assert/strict";
import {sourceLoader} from "./qa-browser-module-loader.mjs";
const base=new URL(process.env.PLAYWRIGHT_BASE_URL??"http://127.0.0.1:3011");
assert.equal(base.origin,"http://127.0.0.1:3011");
const load=sourceLoader({});
const {cityPresets}=load("lib/astrology/panchang-presets.ts");
const {datedPanchangFields,datedPanchangQuery,resolveDatedPanchangQuery}=load("lib/search/dated-panchang.ts");
const {datedPanchangExtensionQualification:m}=load("lib/search/dated-panchang-extension-qualification.ts");
const headers={"accept-language":"en-US,en;q=0.9",cookie:"naksharix-language=en"};
const read=async path=>{const r=await fetch(new URL(path,base),{headers,redirect:"manual",signal:AbortSignal.timeout(30000)});assert.equal(r.status,200,path);return r.text();};
const links=html=>[...html.matchAll(/\bhref="([^"]+)"/gu)].map(m=>m[1].replace(/&amp;/gu,"&"));
const cases=[],held=[],destinations=new Map();
for(const g of Object.values(m.groups)){
 const {cityKey,year,days}=g,city=cityPresets[cityKey];
 const pending=new Set(datedPanchangFields.map(([label])=>label));
 const mask=Buffer.from(g.mask,"base64");
 let accepted=0,unavailable=0;
 for(let i=0;i<days;i++){
  const date=new Date(Date.UTC(year,0,1)+i*86400000).toISOString().slice(0,10);
  const href="/panchang?"+new URLSearchParams({city:cityKey,date}).toString();
  for(let j=0;j<datedPanchangFields.length;j++){
   const [label]=datedPanchangFields[j],query=datedPanchangQuery(label,cityKey,date);
   const bit=i*14+j,available=!!(mask[bit>>3]&(1<<(bit&7)));
   const row=resolveDatedPanchangQuery(query,"en",true);
   assert.equal(!!row,available,query);
   if(!available){held.push({query,href,expected:false});unavailable++;continue;}
   accepted++;
   if(pending.has(label)){
    assert.equal(row.href,href);cases.push({query,href,expected:true});
    const prior=destinations.get(href)??{date,city:city.label,labels:[]};
    prior.labels.push(label);destinations.set(href,prior);pending.delete(label);
   }
  }
 }
 assert.equal(pending.size,0);assert.equal(accepted,g.accepted);assert.equal(unavailable,g.held);
}
assert.equal(cases.length,350);assert.equal(held.length,620);
for(const cityKey of Object.keys(cityPresets))for(const date of ["2025-12-31","2033-01-01"]){
 const query=datedPanchangQuery("Panchang",cityKey,date);
 cases.push({query,href:"/panchang?"+new URLSearchParams({city:cityKey,date}).toString(),expected:false});
}
cases.push(...held);
let passed=0;
for(let i=0;i<cases.length;i+=4){
 await Promise.all(cases.slice(i,i+4).map(async({query,href,expected})=>{
  const html=await read("/search?"+new URLSearchParams({q:query}));
  assert.ok(html.includes("data-search-results"),query);
  assert.equal(links(html).includes(href),expected,query);passed++;
 }));
}
for(const [href,row] of destinations){
 const html=await read(href);
 assert.ok(html.includes('data-panchang-value="Date"'),href);assert.ok(html.includes(row.date),href);assert.ok(html.includes(row.city),href);
 for(const label of row.labels.filter(x=>x!=="Panchang"))assert.ok(html.includes('data-panchang-value="'+label+'"'),href+" "+label);
}
assert.equal(passed,980);
console.log("DATED_PANCHANG_EXTENSION_HTTP_PASS "+JSON.stringify({positive:350,held:620,outsideWindow:10,checked:passed,destinations:destinations.size,productionCalls:0,previewOnly:true}));
