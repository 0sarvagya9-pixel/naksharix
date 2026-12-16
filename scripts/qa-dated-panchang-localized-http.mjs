import assert from "node:assert/strict";
import {sourceLoader} from "./qa-browser-module-loader.mjs";
const base=new URL(process.env.PLAYWRIGHT_BASE_URL??"http://127.0.0.1:3011");
assert.equal(base.origin,"http://127.0.0.1:3011");
const load=sourceLoader({});
const {cityPresets}=load("lib/astrology/panchang-presets.ts");
const {datedPanchangFields,datedPanchangLocalizedQuery,resolveDatedPanchangQuery}=load("lib/search/dated-panchang.ts");
const packs=load("lib/localization/public-copy.json").packs;
const read=async(path,locale)=>{
 const r=await fetch(new URL(path,base),{headers:{"accept-language":locale==="hi"?"hi-IN":"en-IN",cookie:"naksharix-language="+locale},redirect:"manual",signal:AbortSignal.timeout(30000)});
 assert.equal(r.status,200,path);return r.text();
};
const links=html=>[...html.matchAll(/\bhref="([^"]+)"/gu)].map(m=>m[1].replace(/&amp;/gu,"&"));
const cases=[],destinations=new Map();
for(const locale of ["hi","hinglish"])for(const [cityKey,city] of Object.entries(cityPresets)){
 const needed=new Set(datedPanchangFields.map(([label])=>label));
 let unavailable=false;
 for(let day=0;day<365&&(!unavailable||needed.size);day++){
  const date=new Date(Date.UTC(2027,0,1)+day*86400000).toISOString().slice(0,10);
  const href="/panchang?"+new URLSearchParams({city:cityKey,date}).toString();
  for(const [label] of datedPanchangFields){
   const query=datedPanchangLocalizedQuery(locale,label,cityKey,date),actual=resolveDatedPanchangQuery(query,locale,true);
   if(actual&&needed.has(label)){
    cases.push({locale,query,href,expected:true,heading:actual.heading,lang:actual.locale});
    const key=locale+"|"+href,prior=destinations.get(key)??{locale,href,date,city:city.label,labels:[]};
    prior.labels.push(label);destinations.set(key,prior);needed.delete(label);
   }else if(!actual&&!unavailable){
    cases.push({locale,query,href,expected:false});unavailable=true;
   }
  }
 }
 assert.equal(needed.size,0);assert.equal(unavailable,true);
 for(const date of ["2025-12-31","2033-01-01"]){
  cases.push({locale,query:datedPanchangLocalizedQuery(locale,"Panchang",cityKey,date),href:"/panchang?"+new URLSearchParams({city:cityKey,date}).toString(),expected:false});
 }
}
let passed=0;
for(let i=0;i<cases.length;i+=4)await Promise.all(cases.slice(i,i+4).map(async c=>{
 const html=await read("/search?"+new URLSearchParams({q:c.query}),c.locale);
 assert.ok(html.includes("data-search-results"));assert.equal(links(html).includes(c.href),c.expected,c.query);
 if(c.expected)assert.ok(html.includes('lang="'+c.lang+'"'),c.query);
 passed++;
}));
for(const row of destinations.values()){
 const html=await read(row.href,row.locale);
 assert.ok(html.includes(row.date));assert.ok(html.includes(row.city));
 for(const label of row.labels.filter(x=>x!=="Panchang")){
  assert.ok(html.includes('data-panchang-value="'+label+'"'),label);
  assert.ok(html.includes(packs[row.locale][label]),label);
 }
}
assert.equal(passed,170);
console.log("DATED_LOCALIZED_HTTP_PASS "+JSON.stringify({positive:140,held:10,outsideWindow:20,checked:passed,destinations:destinations.size,previewOnly:true,productionCalls:0,nativeApproved:false}));
