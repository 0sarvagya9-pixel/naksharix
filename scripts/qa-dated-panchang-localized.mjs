import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdirSync,writeFileSync} from "node:fs";
import {sourceLoader} from "./qa-browser-module-loader.mjs";
const load=sourceLoader({});
const {cityPresets}=load("lib/astrology/panchang-presets.ts");
const {datedPanchangFields,datedPanchangQuery,datedPanchangLocalizedQuery,resolveDatedPanchangQuery}=load("lib/search/dated-panchang.ts");
const {normalizeSearchTerm,readSearchQuery}=load("lib/search/public-search.ts");
const city=process.argv[2],out=process.env.DATED_LOCALIZED_OUTPUT;
assert.ok(Object.hasOwn(cityPresets,city));assert.ok(out);
const all=new Set(),hash=createHash("sha256"),rows=[];
let accepted=0,held=0,wrongLocale=0,nonPreview=0;
const start=Date.UTC(2026,0,1),end=Date.UTC(2033,0,1);
for(const locale of ["hi","hinglish"]){
 for(let stamp=start;stamp<end;stamp+=86400000){
  const date=new Date(stamp).toISOString().slice(0,10);
  for(const [label,field] of datedPanchangFields){
   const query=datedPanchangLocalizedQuery(locale,label,city,date);assert.ok(query);assert.equal(readSearchQuery(query),query);
   const normalized=normalizeSearchTerm(query),identity=locale+"\0"+normalized;
   assert.ok(!all.has(identity));all.add(identity);
   const original=resolveDatedPanchangQuery(datedPanchangQuery(label,city,date),"en",true);
   const actual=resolveDatedPanchangQuery(query,locale,true);
   assert.equal(!!actual,!!original,query);
   assert.equal(resolveDatedPanchangQuery(query,locale,false),undefined);nonPreview++;
   assert.equal(resolveDatedPanchangQuery(query,"en",true),undefined);wrongLocale++;
   if(!original){held++;continue;}
   assert.deepEqual([actual.cityKey,actual.date,actual.field,actual.href,actual.path],[original.cityKey,original.date,original.field,original.href,original.path]);
   assert.equal(actual.heading,query);
   assert.equal(actual.locale,locale==="hi"?"hi":"hi-Latn");
   assert.ok(actual.answer.includes(locale==="hi"?"अंग्रेज़ी":"English"));
   const row={locale,query,normalized,cityKey:city,date,label,field,href:original.href,
    state:"EXACT_PREVIEW_NAVIGATION_CANDIDATE",source:"existing-rendered-field-and-frozen-availability-receipt",
    nativeApproved:false,productionApproved:false,searchVolumeVerified:false};
   const line=JSON.stringify(row)+"\n";hash.update(line);rows.push(line);accepted++;
  }
 }
 for(const date of ["2025-12-31","2033-01-01","2027-02-29","2032-02-30"]){
  const q=datedPanchangLocalizedQuery(locale,"Panchang",city,date);
  assert.equal(resolveDatedPanchangQuery(q,locale,true),undefined);
 }
 const q=datedPanchangLocalizedQuery(locale,"Yoga",city,"2028-02-29");
 for(const bad of ["not "+q,q+" guaranteed",q.replace("2028-02-29","2028/02/29"),q.replace("2028-02-29","2028-02-29T12:00")])
  assert.equal(resolveDatedPanchangQuery(bad,locale,true),undefined,bad);
}
assert.equal(all.size,2*2557*14);assert.equal(accepted+held,all.size);assert.equal(nonPreview,all.size);assert.equal(wrongLocale,all.size);
mkdirSync(out,{recursive:true});
writeFileSync(out+"/"+city+".jsonl",rows.join(""));
const receipt={city,accepted,held,total:all.size,nonPreviewDenied:nonPreview,wrongLocaleDenied:wrongLocale,rowsSha256:hash.digest("hex"),nativeApproved:false,productionApproved:false,realProviderCalls:0};
writeFileSync(out+"/"+city+".json",JSON.stringify(receipt,null,2)+"\n");
console.log("DATED_LOCALIZED_CANDIDATES_PASS "+JSON.stringify(receipt));
