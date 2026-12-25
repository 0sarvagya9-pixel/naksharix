import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { browserModules, sourceLoader } from "./qa-browser-module-loader.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { expect } = require("@playwright/test");
const env = { GEMINI_MODEL:"test-model", GEMINI_API_KEY:"" };
let limited=false;
const load=sourceLoader({"server-only":{}, "@/lib/env":{env},
  "@/lib/monitoring/logger":{logger:{info(){},warn(){},error(){}}},
  "@/lib/rate-limit":{checkRateLimit:async()=>limited?Response.json({error:"synthetic"},{status:429}):null}
});
const {POST}=load("app/api/tarot/route.ts");
const {tarotDeck}=load("lib/astrology/constants.ts");
const {publicTarotSpreads}=load("lib/astrology/tarot-spreads.ts");
const {cardReflection,parseTarotReading,tarotNotes,tarotSpanishLabels}=load("lib/astrology/tarot-reading.ts");
const {t}=load("lib/i18n.ts");
const cards=load("lib/astrology/tarot-card-reflections.json");
const languageCodes=["en","hi","hinglish","es"];
async function post(data) {
  return POST(new Request("https://tarot.test/api/tarot",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(data)}));
}
assert.deepEqual(Object.keys(cards),tarotDeck);
let prompts=0, routeCases=0;
for(const code of languageCodes){
 for(const name of tarotDeck){
  const up=cardReflection({name,reversed:false},code), down=cardReflection({name,reversed:true},code);
  assert.ok(up.name && up.text.length>15 && down.text.length>15);
  assert.notEqual(up.text,down.text);
  prompts+=2;
 }
}
for(const locale of ["en","hi","hinglish"]){
 for(const [spread,count] of [["daily",1],["three-card",3],["love",3],["career",3],["celtic-cross",10]]){
  const res=await post({spread,locale,question:"What next?"});
  assert.equal(res.status,200);
  const {data:{reading}}=await res.json();
  assert.equal(reading.interpretationSource,"editorial");
  assert.ok(reading.interpretation.length>20);
  assert.equal(reading.locale,locale);
  assert.equal(new Set(reading.cards.map(x=>x.name)).size,count);
  routeCases++;
 }
}
for(const body of [{spread:"unknown"},{spread:"love",locale:"es"},{question:"x".repeat(241)}]){
 assert.equal((await post(body)).status,422);routeCases++;
}
limited=true;assert.equal((await post({spread:"love"})).status,429);limited=false;routeCases++;
const originalFetch=globalThis.fetch;
try {
 env.GEMINI_API_KEY="fixture";
 for(const [transport,expected] of [
  [()=>Response.json({candidates:[{content:{parts:[{text:"Fixture model answer."}]}}]}),"model"],
  [()=>Response.json({candidates:[]}),"editorial"],
  [()=>Response.json({error:"fixture"},{status:503}),"editorial"],
  [()=>{throw Error("offline");},"editorial"]
 ]){
  globalThis.fetch=async()=>transport();
  const res=await post({spread:"love",locale:"hi",question:"Fixture"});
  const reading=(await res.json()).data.reading;
  assert.equal(reading.interpretationSource,expected);
  assert.equal(reading.interpretation==="Fixture model answer.",expected==="model");
  routeCases++;
 }
} finally {globalThis.fetch=originalFetch;env.GEMINI_API_KEY="";}
const spread=publicTarotSpreads[0], valid={spread:spread.id,cards:spread.positions.map((position,i)=>({position,name:tarotDeck[i],reversed:Boolean(i%2)}))};
assert.ok(parseTarotReading(valid,spread,"en"));
for(const value of [null,{}, {...valid,spread:"career"},{...valid,cards:[]},{...valid,cards:valid.cards.slice(1)},
 ...[{name:"unknown"},{name:tarotDeck[1]},{position:"Wrong"},{reversed:"yes"}].map(change=>({...valid,cards:[{...valid.cards[0],...change},...valid.cards.slice(1)]}))]){
 assert.equal(parseTarotReading(value,spread,"en"),undefined);routeCases++;
}
console.log("TAROT_VALUES_AND_ROUTE_PASS "+JSON.stringify({cards:tarotDeck.length,orientationPrompts:prompts,displayLocales:languageCodes.length,routeAndContractCases:routeCases}));

const entries=["components/tarot-page-content.tsx","components/tarot-spread-guide.tsx","lib/i18n.ts"];
const external=["react","framer-motion","lucide-react","@/components/ui/button","@/components/ui/card","@/components/ui/textarea","@/components/section","@/components/home/editorial-service-banner","@/components/language-provider","@/lib/security/csrf","next/link"];
const bundle=browserModules(entries,external);
const source=JSON.stringify(entries.map(file=>path.resolve(file)));
const setup=`(()=>{
const box=tag=>({children,variant,initial,animate,transition,...props})=>React.createElement(tag,props,children);
function externalRequire(name){
 switch(name){
 case "react": return React;
 case "framer-motion": return {motion:{div:box("div")}};
 case "lucide-react": return new Proxy({},{get:()=>()=>null});
 case "@/components/ui/button": return {Button:box("button")};
 case "@/components/ui/card": return {Card:box("section"),CardContent:box("div")};
 case "@/components/ui/textarea": return {Textarea:box("textarea")};
 case "@/components/section": return {Section:box("section")};
 case "@/components/home/editorial-service-banner": return {EditorialServiceBanner:({headline,caption})=>React.createElement("header",{},headline,caption)};
 case "next/link": return {__esModule:true,default:box("a")};
 case "@/components/language-provider": return {useLanguage:()=>({locale:window.base,apiLocale:window.base,preview:window.preview?{code:window.preview}:undefined,previewEnabled:Boolean(window.preview),tr:key=>translations.t(window.base,key)})};
 case "@/lib/security/csrf":return {secureFetch:(url,options)=>fetch(url,options)};
 }
}
${bundle}
const [reader,guide,translations]=${source}.map(actualRequire);
let root;
window.mountReader=({base,preview})=>{ if(root)root.unmount();window.base=base;window.preview=preview;root=ReactDOM.createRoot(document.getElementById("root"));root.render(React.createElement(React.Fragment,{},React.createElement(guide.TarotServiceHeader),React.createElement(reader.TarotPageContent),React.createElement(guide.TarotSpreadGuide)));};
})();`;
const browser=await chromium.launch({headless:true,args:["--no-sandbox"],...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})});
const page=await browser.newPage(),errors=[];
let scenario="valid",requests=0,release;
page.on("pageerror",error=>errors.push(error.message));
await page.route("https://tarot.test/**",async route=>{
 if(!route.request().url().endsWith("/api/tarot"))return route.fulfill({contentType:"text/html",body:'<!doctype html><div id="root"></div>'});
 requests++;
 if(scenario==="offline")return route.abort();
 if(scenario==="hold")await new Promise(resolve=>{release=resolve;});
 if(scenario==="malformed")return route.fulfill({json:{data:{reading:{cards:[]}}}});
 if(scenario==="limited")return route.fulfill({status:429,json:{error:"fixture"}});
 const response=await post(route.request().postDataJSON());
 return route.fulfill({status:response.status,contentType:"application/json",body:await response.text()});
});
let browserCases=0;
try {
 await page.goto("https://tarot.test/");
 await page.addScriptTag({path:path.join(path.dirname(require.resolve("react/package.json")),"umd/react.development.js")});
 await page.addScriptTag({path:path.join(path.dirname(require.resolve("react-dom/package.json")),"umd/react-dom.development.js")});
 await page.addScriptTag({content:setup});
 for(const [base,preview,display] of [["en","","en"],["hi","","hi"],["hinglish","","hinglish"],["hi","es","es"],["hi","fr","hi"]]){
  await page.evaluate(value=>window.mountReader(value),{base,preview});
  const label=key=>display==="es"?tarotSpanishLabels[key]:t(base,key);
  const box=page.getByRole("textbox"),shuffle=page.getByRole("button",{name:label("shuffle"),exact:true}),draw=page.getByRole("button",{name:label("drawCards"),exact:true}),reveal=page.getByRole("button",{name:label("reveal"),exact:true});
  await shuffle.click();await expect(page.getByRole("alert")).toHaveText(tarotNotes[display].required);
  await expect(box).toBeFocused();
  for(const s of publicTarotSpreads){
   await page.getByRole("button",{name:new RegExp("^"+label(s.labelKey).replace(/[.*+?^${}()|[\]\\]/g,"\\$&"))}).click();
   await box.fill("  A reflective question?  ");
   await shuffle.click();await draw.click();scenario="malformed";
   await reveal.click();await expect(page.getByRole("alert")).toHaveText(tarotNotes[display].failed);
   await expect(box).toHaveValue("  A reflective question?  ");
   scenario="limited";await reveal.click();await expect(page.getByRole("alert")).toHaveText(tarotNotes[display].limited);
   scenario="offline";await reveal.click();await expect(page.getByRole("alert")).toHaveText(tarotNotes[display].failed);
   scenario="hold";const before=requests;
   await reveal.evaluate(el=>{el.click();el.click();});
   await expect.poll(()=>Boolean(release)).toBe(true);
   await expect(box).toBeDisabled();await expect(shuffle).toBeDisabled();assert.equal(requests,before+1);
   release();release=undefined;scenario="valid";
   await expect(page.getByText(tarotNotes[display].prompts[s.id],{exact:true})).toBeVisible();
   const lang=display==="hinglish"?"hi-Latn":display;
   const names=await page.locator('div[aria-hidden="false"] h3').allTextContents();
   assert.equal(names.length,3);
   for(const name of names)assert.ok(tarotDeck.some(key=>cards[key][display].name===name));
   await expect(page.locator('div[aria-hidden="false"] h3').first()).toHaveAttribute("lang",lang);
   await expect(page.getByText(tarotNotes[display].extra,{exact:true})).toHaveCount(0);
   const cardLink=page.locator('div[aria-hidden="false"] h3 a').first();
   const href=await cardLink.getAttribute("href");
   const target=page.locator(href);
   await cardLink.click();
   await expect(target).toBeVisible();
   assert.equal(await target.locator("xpath=..").locator("summary").textContent(),names[0]);
   assert.deepEqual(await target.locator("dt").allTextContents(),[label("upright"),label("reversed")]);
   await box.fill("Changed question");await expect(reveal).toBeDisabled();
   browserCases+=6;
  }
  const entries=page.locator('details:has(dl[id^="tarot-card-"])');
  await expect(entries).toHaveCount(tarotDeck.length);
  for(const [index,name] of tarotDeck.entries()){
   const entry=entries.nth(index), reference=cards[name][display];
   await expect(entry.locator("summary")).toHaveText(reference.name);
   assert.deepEqual(await entry.locator("dd").allTextContents(),[reference.upright,reference.reversed]);
  }
  const summary=entries.first().locator("summary");
  const wasOpen=await entries.first().evaluate(el=>el.open);
  await summary.focus();await summary.press("Enter");
  await expect.poll(()=>entries.first().evaluate(el=>el.open)).toBe(!wasOpen);
  browserCases+=tarotDeck.length+1;
 }
 assert.deepEqual(errors,[]);
 console.log("TAROT_BROWSER_PASS "+JSON.stringify({browserCases,flows:5,spreads:3,requests,network:"isolated Chromium transport / actual local route"}));
} finally {await browser.close();}
