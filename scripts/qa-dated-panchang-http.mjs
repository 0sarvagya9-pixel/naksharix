import assert from "node:assert/strict";
import {sourceLoader} from "./qa-browser-module-loader.mjs";

const base=new URL(process.env.PLAYWRIGHT_BASE_URL??"http://127.0.0.1:3011");
assert.ok(base.protocol==="http:" && base.hostname==="127.0.0.1" && base.port==="3011");
const load=sourceLoader({});
const {cityPresets}=load("lib/astrology/panchang-presets.ts");
const {datedPanchangFields,datedPanchangQuery,resolveDatedPanchangQuery}=load("lib/search/dated-panchang.ts");
const headers={"accept-language":"en-US,en;q=0.9",cookie:"naksharix-language=en"};
const read=async path=>{
  const response=await fetch(new URL(path,base),{headers,redirect:"manual",signal:AbortSignal.timeout(30000)});
  assert.equal(response.status,200,path);
  return response.text();
};
const links=html=>[...html.matchAll(/\bhref="([^"]+)"/gu)].map(m=>m[1].replace(/&amp;/gu,"&"));
const cases=[],destinations=new Map(),held=[];
const start=Date.UTC(2027,0,1);
for(const [cityKey,city] of Object.entries(cityPresets)){
  const pending=new Set(datedPanchangFields.map(([label])=>label));
  for(let day=0;day<731;day++){
    const date=new Date(start+day*86400000).toISOString().slice(0,10);
    const href="/panchang?"+new URLSearchParams({city:cityKey,date}).toString();
    for(const [label] of datedPanchangFields){
      const query=datedPanchangQuery(label,cityKey,date);
      const row=resolveDatedPanchangQuery(query,"en",true);
      if(row && pending.has(label)){
        assert.equal(row.href,href);
        cases.push({query,href,expected:true});
        destinations.set(href,{date,city:city.label,label});
        pending.delete(label);
      }else if(!row){
        held.push({query,href,expected:false});
      }
    }
  }
  assert.equal(pending.size,0,cityKey);
}
assert.equal(cases.length,70);
assert.equal(held.length,245);
for(const cityKey of Object.keys(cityPresets)){
  for(const date of ["2026-12-31","2029-01-01"]){
    const query=datedPanchangQuery("Panchang",cityKey,date);
    cases.push({query,href:"/panchang?"+new URLSearchParams({city:cityKey,date}).toString(),expected:false});
  }
}
cases.push(...held);
let passed=0;
for(let start=0;start<cases.length;start+=4){
  await Promise.all(cases.slice(start,start+4).map(async ({query,href,expected})=>{
    const html=await read("/search?"+new URLSearchParams({q:query}));
    assert.ok(html.includes('data-search-results'),query);
    assert.equal(links(html).includes(href),expected,query);
    passed++;
  }));
}
for(const [href,row] of destinations){
  const html=await read(href);
  assert.ok(html.includes('data-panchang-value="Date"'),href);
  assert.ok(html.includes(row.date),href);
  assert.ok(html.includes(row.city),href);
}
assert.equal(passed,325);
console.log("DATED_PANCHANG_HTTP_PASS "+JSON.stringify({positive:70,held:245,outsideWindow:10,checked:passed,destinations:destinations.size,productionCalls:0,previewOnly:true}));
