import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
const require = createRequire(import.meta.url);
const ts = require("typescript");
const { chromium, firefox, webkit } = require("playwright");
const { expect } = require("@playwright/test");
const source = readFileSync("components/puja/kumbh-event-promotion.tsx", "utf8");
const widget = readFileSync("components/ask-ai-astro-widget.tsx", "utf8");
assert.ok(widget.includes("data-astro-panel role=\"dialog\" aria-modal=\"false\""), "Use the shipped non-modal widget marker");
const compiled = ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
const bundle = "(()=>{const module={exports:{}};const fixture={id:'synthetic-kumbh',eventTitle:'Synthetic event',city:'Synthetic city'};function require(name){if(name==='react')return React;if(name==='next/image')return {__esModule:true,default:()=>null};if(name==='next/link')return {__esModule:true,default:props=>React.createElement('a',{href:props.href,onClick:props.onClick},props.children)};if(name==='lucide-react')return new Proxy({},{get:()=>()=>null});if(name==='@/lib/puja/service-catalogue')return {visibleKumbhEvents:()=>[fixture],kumbhEventRequestOpen:()=>true,displayKumbhDate:()=> 'Synthetic date',KUMBH_2027_SOURCE:'#'};throw Error('Unexpected dependency '+name);}(function(module,exports,require){"+compiled+"})(module,module.exports,require);window.mountPromo=()=>{const root=ReactDOM.createRoot(document.getElementById('root'));root.render(React.createElement(module.exports.KumbhHomePromotion,{availableIds:[fixture.id],initialNow:Date.now()}));};})()";
const react=path.join(path.dirname(require.resolve("react/package.json")),"umd/react.development.js");
const reactDom=path.join(path.dirname(require.resolve("react-dom/package.json")),"umd/react-dom.development.js");
const results=[];
const origin="http://astro-promo-fixture.invalid/";
const key="naksharix:kumbh-2027:home-promo:v1";
for(const [name,engine] of [["chromium",chromium],["firefox",firefox],["webkit",webkit]]){
  const browser=await engine.launch({headless:true,...(name==="chromium"?{args:["--no-sandbox"]}:{})});
  const context=await browser.newContext({serviceWorkers:"block"});
  const page=await context.newPage();
  const errors=[];page.on("pageerror",error=>errors.push(error.message));
  await page.route("**/*",route=>route.request().url()===origin?route.fulfill({contentType:"text/html",body:"<!doctype html><html><body><div id='root'></div><div id='chat'></div></body></html>"}):route.abort());
  const promo=page.locator('dialog[aria-labelledby="kumbh-promo-title"]');
  async function mount(chat,clear){
    await page.goto(origin);
    if(clear)await page.evaluate(k=>sessionStorage.removeItem(k),key);
    await page.addScriptTag({path:react});
    await page.addScriptTag({path:reactDom});
    await page.addScriptTag({content:bundle});
    await page.evaluate(active=>{
      if(active){const panel=document.createElement("section");panel.setAttribute("data-astro-panel","true");panel.setAttribute("role","dialog");panel.setAttribute("aria-modal","false");panel.innerHTML="<button>Keep chatting</button>";document.getElementById("chat").append(panel);}
      window.mountPromo();
    },chat);
    await expect(promo).toBeAttached();
  }
  try{
    // Actual shipped promotion effect runs with a deterministic eligible event.
    // A chat open before the original five-second timer must never be covered.
    await mount(true,true);
    await page.waitForTimeout(5400);
    await expect(promo).not.toHaveAttribute("open","");
    await expect(page.getByRole("button",{name:"Keep chatting"})).toBeEnabled();
    await page.getByRole("button",{name:"Keep chatting"}).click();
    assert.equal(await page.evaluate(k=>sessionStorage.getItem(k),key),null);
    results.push({browser:name,case:"active chat not interrupted; promo not falsely recorded shown",status:"PASS"});
    // Next eligible home visit without an active chat preserves the promotion.
    await mount(false,false);
    await expect(promo).toHaveAttribute("open","",{timeout:8000});
    assert.equal(await page.evaluate(k=>sessionStorage.getItem(k),key),"shown");
    await page.getByRole("button",{name:"Close Kumbh promotion"}).click();
    await expect(promo).not.toHaveAttribute("open","");
    results.push({browser:name,case:"ordinary promotion still opens and dismisses on a later eligible visit",status:"PASS"});
    // Keep existing once-per-session behavior.
    await mount(false,false);
    await page.waitForTimeout(5400);
    await expect(promo).not.toHaveAttribute("open","");
    results.push({browser:name,case:"already shown promotion stays closed within session",status:"PASS"});
    assert.deepEqual(errors,[]);
  }finally{await context.close();await browser.close();}
}
assert.equal(results.length,9);
writeFileSync("astro-promotion-interlock.json",JSON.stringify({status:"PASS",scope:"isolated actual promotion component with synthetic eligible event",results},null,2));
console.log("ASTRO_PROMOTION_INTERLOCK_PASS",JSON.stringify(results));
