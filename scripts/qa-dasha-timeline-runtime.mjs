import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module,{createRequire} from "node:module";
const require=createRequire(import.meta.url),ts=require("typescript");
const resolve=Module._resolveFilename;
Module._resolveFilename=function(n,...a){return resolve.call(this,n.startsWith("@/")?path.resolve(n.slice(2)):n,...a)};
require.extensions[".ts"]=function(m,f){m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f)};
const {calculateVimshottariDasha:legacy,resolveDashaBirthInstant}=require("@/lib/astrology/core-calculations");
const {calculateVimshottariDasha:precise}=require("@/lib/astrology/premium-engine/dasha");
const order=["Ketu","Venus","Sun","Moon","Mars","Rahu","Jupiter","Saturn","Mercury"],weights=[7,20,6,10,7,18,16,19,17],year=365.2425*86400000;
const birth=new Date("2000-01-01T00:00:00.000Z"),base=birth.getTime(),span=360/27;
let cases=0,assertions=0;
const eq=(a,b,message)=>{assert.equal(a,b,message);assertions++};
const ok=(v,message)=>{assert.ok(v,message);assertions++};
const time=(x)=>Date.parse(x);
function expected(lon,at){
 const index=Math.floor(lon/span),first=index%9,progress=(lon-index*span)/span;
 let start=base-Math.round(progress*weights[first]*year);
 for(let i=0;i<12;i++){
  const idx=(first+i)%9,end=start+Math.round(weights[idx]*year);
  if(at>=start&&at<end){
   let cumulative=0,childStart=start;
   for(let j=0;j<9;j++){
    const sub=(idx+j)%9;cumulative+=weights[sub];
    const childEnd=j===8?end:start+Math.round((end-start)*cumulative/120);
    if(at>=childStart&&at<childEnd){
     let thirdStart=childStart,thirdWeight=0;
     for(let k=0;k<9;k++){
      const third=(sub+k)%9;
      thirdWeight+=weights[third];
      const thirdEnd=k===8?childEnd:childStart+Math.round((childEnd-childStart)*thirdWeight/120);
      if(at<thirdEnd)return {major:order[idx],sub:order[sub],majorEnd:end,childEnd,childStart,third:order[third],thirdStart,thirdEnd};
      thirdStart=thirdEnd;
     }
    }
    childStart=childEnd;
   }
  }
  start=end;
 }
 return null;
}
for(let n=0;n<27;n++)for(const f of [.005,.25,.5,.9,.9999]){
 const lon=(n+f)*span,planet={planet:"Moon",sign:"Aries",absoluteLongitude:lon};
 const current=new Date(base+Math.round((n%5)*13.25*year));
 const canonical=precise({moonLongitude:lon,birthDateTime:birth,currentDate:current,includePratyantar:true});
 const pub=legacy([planet],birth,"en",current),ref=expected(lon,current.getTime());
 eq(canonical.current.mahadasha?.lord,ref.major,"canonical major");
 eq(canonical.current.antardasha?.lord,ref.sub,"canonical sub");
 eq(pub.currentMahadasha?.planet,ref.major,"public major");
 eq(pub.currentAntardasha?.planet,ref.sub,"public sub");
 const active=pub.currentPratyantar;
 eq(active?.mahadashaLord,ref.major,"third level major lord");
 eq(active?.antardashaLord,ref.sub,"third level intermediate lord");
 eq(active?.lord,ref.third,"third level active lord");
 ok(Math.abs(time(active.startsAt)-ref.thirdStart)<=2,"third model start, including any prebirth portion");
 ok(Math.abs(time(active.endsAt)-ref.thirdEnd)<=2,"third model end");
 assert.deepEqual(active,canonical.current.pratyantar);assertions++;
 ok(Math.abs(time(pub.currentMahadasha.endsAtUtc)-ref.majorEnd)<=2,"exact major boundary");
 ok(Math.abs(time(pub.currentAntardasha.endsAtUtc)-ref.childEnd)<=2,"exact sub boundary");
 eq(time(pub.mahadashas[0].startsAtUtc),base,"customer timeline begins at birth");
 for(const m of pub.mahadashas){
  eq(m.antardashas[0].startsAtUtc,m.startsAtUtc,"children begin at clipped parent");
  eq(m.antardashas.at(-1).endsAtUtc,m.endsAtUtc,"children end at parent");
  for(let j=1;j<m.antardashas.length;j++)eq(m.antardashas[j-1].endsAtUtc,m.antardashas[j].startsAtUtc,"no subperiod gap");
 }
 const parts=canonical.pratyantarDashas;
 eq(parts[0].startsAt,canonical.current.antardasha.startsAt,"nested start");
 eq(parts.at(-1).endsAt,canonical.current.antardasha.endsAt,"nested end");
 for(let i=1;i<parts.length;i++)eq(parts[i-1].endsAt,parts[i].startsAt,"nested contiguous");
 cases++;
}
const lateMoon=[{planet:"Moon",sign:"Aries",absoluteLongitude:12}];
eq(legacy(lateMoon,birth,"en",birth).currentAntardasha.planet,"Mercury","reproduce original 90%-elapsed first major bug");
eq(legacy(lateMoon,birth,"en",new Date(base-1)).currentMahadasha,undefined,"no invented prebirth current period");
eq(legacy(lateMoon,birth,"en",new Date("2300-01-01")).currentMahadasha,undefined,"no invented out-of-range period");
eq(resolveDashaBirthInstant({dateOfBirth:"2000-01-01",timeOfBirth:"05:30:59",timezone:"5.5"}).toISOString(),"2000-01-01T00:00:59.000Z","birth seconds and timezone preserved");
const canonical=precise({moonLongitude:12,birthDateTime:birth,currentDate:birth});
const transition=time(canonical.current.mahadasha.endsAt);
eq(legacy(lateMoon,birth,"en",new Date(transition-1)).currentMahadasha.planet,"Ketu","half-open boundary before");
eq(legacy(lateMoon,birth,"en",new Date(transition)).currentMahadasha.planet,"Venus","half-open boundary at");
const natal=legacy(lateMoon,birth,"en",birth);
ok(time(natal.currentPratyantar.startsAt)<base,"preserve complete mathematical period crossing birth");
for(const boundary of [natal.currentPratyantar.endsAt,natal.currentAntardasha.endsAtUtc,natal.currentMahadasha.endsAtUtc]){
 const before=legacy(lateMoon,birth,"en",new Date(time(boundary)-1));
 const at=legacy(lateMoon,birth,"en",new Date(boundary));
 const after=legacy(lateMoon,birth,"en",new Date(time(boundary)+1));
 eq(before.currentPratyantar.endsAt,boundary,"third ends at exclusive boundary");
 eq(at.currentPratyantar.startsAt,boundary,"new third begins at boundary");
 eq(at.currentPratyantar.mahadashaLord,at.currentMahadasha.planet,"new major parent");
 eq(at.currentPratyantar.antardashaLord,at.currentAntardasha.planet,"new sub parent");
 assert.deepEqual(at.currentPratyantar,after.currentPratyantar);assertions++;
}
for(const chart of [legacy(lateMoon,birth,"en",new Date(base-1)),legacy(lateMoon,birth,"en",new Date("2300-01-01")),legacy([],birth,"en",birth)]){
 eq(chart.currentPratyantar,undefined,"no active third before birth, beyond range or without Moon position");
}
{
 require.extensions[".tsx"]=function(m,f){m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,f)};
 const {createElement}=require("react"),{renderToStaticMarkup}=require("react-dom/server");
 const {CurrentPratyantar}=require("@/components/kundli/current-pratyantar");
 const {translatePlanet}=require("@/lib/kundli/chart-mapping");
 const row=(payload,language)=>renderToStaticMarkup(createElement(CurrentPratyantar,{period:payload.currentPratyantar,language}));
 const saved={...natal};delete saved.currentPratyantar;
 const period=natal.currentPratyantar;
 for(const language of ["en","hi","hinglish"]){
  eq(row(saved,language),"","old saved chart has no invented third-level row");
  const html=row(JSON.parse(JSON.stringify(natal)),language);
  const chain=[period.mahadashaLord,period.antardashaLord,period.lord].map(lord=>translatePlanet(lord,language)).join(" / ");
  ok(html.includes(chain),"localized parent and child lords");
  ok(html.includes('dateTime="'+period.startsAt+'"')&&html.includes('dateTime="'+period.endsAt+'"'),"two exact UTC timestamps");
 }
 eq(JSON.stringify(natal).includes("pratyantarDashas"),false,"public chart omits nested arrays");
}
console.log("DASHA_TIMELINE_RUNTIME_PASS="+JSON.stringify({cases,assertions,yearDays:365.2425,scope:"independent arithmetic reference for fixed year convention, actual canonical and public functions; no predictive certification"}));

{
 const D=require("@/lib/astrology/premium-engine/dasha"),V=require("@/lib/astrology/varga/partition"),C=require("@/lib/astrology/core-calculations");
 let windowCases=0,windowChecks=0,d60Checks=0,chalitChecks=0;
 // Independent cumulative integer-millisecond partition, beginning with the
 // original complete parent rather than a clipped report period.
 for(let n=0;n<27;n++)for(const f of [.005,.25,.5,.9,.9999]){
  const moonLongitude=(n+f)*span,d=D.calculateVimshottariDasha({moonLongitude,birthDateTime:birth,currentDate:birth});
  for(const m of d.mahadashas.slice(0,3)){
   const t=Date.parse(m.endsAt),from=new Date(Math.max(base,t-30*86400000)),to=new Date(t+40*86400000);
   const actual=D.calculateVimshottariPratyantarWindow({moonLongitude,birthDateTime:birth,from,to}),reference=[];
   for(const p of d.antardashas){
    const start=Date.parse(p.startsAt),end=Date.parse(p.endsAt);if(end<=from.getTime()||start>=to.getTime())continue;
    const i=order.indexOf(p.lord);let cumulative=0,last=start;
    for(let j=0;j<9;j++){const idx=(i+j)%9;cumulative+=weights[idx];const next=j===8?end:start+Math.round((end-start)*cumulative/120);
     if(next>from.getTime()&&last<to.getTime())reference.push([p.mahadashaLord,p.lord,order[idx],last,next]);last=next;}
   }
   assert.deepEqual(actual.map(p=>[p.mahadashaLord,p.antardashaLord,p.lord,Date.parse(p.startsAt),Date.parse(p.endsAt)]),reference);
   assert.ok(actual.length&&Date.parse(actual[0].startsAt)<=from.getTime()&&Date.parse(actual.at(-1).endsAt)>=to.getTime());windowChecks+=2;windowCases++;
   for(let i=1;i<actual.length;i++){assert.equal(actual[i].startsAt,actual[i-1].endsAt);windowChecks++;}
  }
 }
 assert.throws(()=>D.calculateVimshottariPratyantarWindow({moonLongitude:1,birthDateTime:birth,from:birth,to:birth}));
 assert.deepEqual(D.calculateVimshottariPratyantarWindow({moonLongitude:1,birthDateTime:birth,from:new Date("1999-01-01"),to:birth}),[]);windowChecks+=2;
 for(let s=0;s<12;s++)for(let part=0;part<60;part++){
  const lon=s*30+part/2;assert.equal(V.natalSeedD60Coordinates(lon).signIndex,(s+part)%12);
  assert.equal(V.classicalVargaCoordinates("D60",lon).signIndex,part%12);d60Checks+=2;
 }
 assert.equal(V.natalSeedD60Coordinates(222+58/60).signIndex,8);d60Checks++;
 const zodiac=["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
 for(let a=0;a<12;a++){
  const asc=a*30+15,p=zodiac.map((sign,i)=>({planet:String(i),sign,degree:7,absoluteLongitude:i*30+7,house:(i-a+12)%12+1}));
  for(const input of [p,[...p].reverse(),p.slice(3),[]]){
   const result=C.calculateChalitChart(input,asc);
   assert.deepEqual(result.houses.map(h=>h.sign),Array.from({length:12},(_,i)=>zodiac[(a+i)%12]));
   assert.equal(result.houses.flatMap(h=>h.planets).length,input.length);chalitChecks+=2;
  }
 }
 console.log("P0_NESTED_TIMELINE_D60_CHALIT_PASS "+JSON.stringify({windowCases,windowChecks,d60Checks,chalitChecks,scope:"fixed-year arithmetic, named D60 convention and existing equal-house Chalit labels; not professional astrology certification"}));
}

{
 const {nakshatraFromLongitude,nakshatras}=require("@/lib/astrology/own-engine/nakshatra");
 const view=new DataView(new ArrayBuffer(8));
 function adjacent(value,direction){
   view.setFloat64(0,value);
   view.setBigUint64(0,view.getBigUint64(0)+BigInt(direction));
   return view.getFloat64(0);
 }
 let padaCases=0,dashaCases=0;
 for(let sector=1;sector<108;sector++){
   const boundary=sector*12000/3600;
   for(const [longitude,expected] of [[adjacent(boundary,-1),sector-1],[boundary,sector],[adjacent(boundary,1),sector]]){
     const mansion=Math.floor(expected/4),chart=nakshatraFromLongitude(longitude);
     assert.equal(chart.name,nakshatras[mansion]);assert.equal(chart.pada,expected%4+1);padaCases++;
     if(sector%4!==0)continue;
     const result=precise({moonLongitude:longitude,birthDateTime:birth,currentDate:birth});
     assert.equal(result.birthMoonLongitude,longitude);
     assert.equal(result.birthNakshatra,chart.name);
     assert.equal(result.startingMahadashaLord,order[mansion%9]);dashaCases++;
   }
 }
 const {calculatePanchang}=require("@/lib/astrology/own-engine/panchang");
 const original=process.env.TZ;
 let weekdayCases=0;
 try{
   for(const zone of ["UTC","America/Los_Angeles","Pacific/Auckland"]){
     process.env.TZ=zone;
     const p=calculatePanchang({date:new Date("2026-11-25T19:00:00Z"),latitude:28.61,longitude:77.21,timezoneOffset:5.5,moonLongitude:280000/3000,sunLongitude:0});
     assert.equal(p.date,"2026-11-26");assert.equal(p.vaar,"Thursday");assert.equal(p.yoga,"Dhriti");weekdayCases++;
   }
 }finally{if(original===undefined)delete process.env.TZ;else process.env.TZ=original;}
 console.log("P0_LUNAR_BOUNDARY_AND_CIVIL_WEEKDAY_PASS",JSON.stringify({padaCases,dashaCases,weekdayCases}));
}
