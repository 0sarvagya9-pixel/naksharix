import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import Module, {createRequire} from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const resolve = Module._resolveFilename, load = Module._load;
let inventory = [];
const stubs = {
  "server-only": {},
  "@/lib/security/rate-limit": {getRequestIp: () => "127.0.0.1", rateLimitResponse: () => null},
  "@/lib/reports/manual-offerings": {getPublishedManualReportOffers: async () => ({})},
  "@/lib/puja/offerings": {getPublishedPujaOffers: async () => ({})},
  "@/lib/shop/catalogue-store": {getShopCatalogue: async () => ({storageReady: true, products: [
    {id:"item",slug:"item",name:{en:"Published item",hi:"प्रकाशित वस्तु",hinglish:"Published vastu"},
      category:"gemstones",status:"active",unitPricePaise:1234,shortDescription:{en:"Legacy description"}},
    {id:"private",status:"draft"},...inventory,
  ]})},
  "@/lib/api": {ok:(data,options)=>Response.json({data},options),handleApiError:e=>{throw e}},
};
Module._resolveFilename = function(name,...args) {return resolve.call(this,name.startsWith("@/")?path.resolve(name.slice(2)):name,...args)};
Module._load = function(name,...args) {return Object.hasOwn(stubs,name)?stubs[name]:load.call(this,name,...args)};
require.extensions[".ts"] = (module,file) => module._compile(ts.transpileModule(readFileSync(file,"utf8"),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true},
}).outputText,file);
globalThis.fetch = async () => {throw Error("External request in isolated mobile catalogue QA")};
const {NextRequest} = require("next/server");
const catalog = require("./../app/api/mobile/catalogue/route.ts").GET;
const calendar = require("./../app/api/puja/calendar/route.ts").GET;
const {manualReports,categoryLabel} = require("@/lib/manual-catalogue");
const {reminderEventName} = require("@/lib/calendar/reminder-copy");
const base=await (await calendar(new Request("http://localhost/api/puja/calendar"))).json();
assert.equal(base.data.locale, "en");
let reportTitles=0, calendarLabels=0;
for(const locale of ["en","hi","hinglish","unknown"]) {
  const resolved=locale==="unknown"?"en":locale;
  const url="http://localhost/api/mobile/catalogue?locale="+locale;
  const response=await catalog(new NextRequest(url));
  const {data}=await response.json();
  assert.equal(data.meta.locale,resolved);
  assert.equal(response.headers.get("cache-control"),"no-store");
  assert.equal(data.shop.length,1);
  assert.equal(data.shop[0].title,{en:"Published item",hi:"प्रकाशित वस्तु",hinglish:"Published vastu"}[resolved]);
  assert.equal(data.shop[0].subtitle,"Legacy description");
  assert.equal(data.shop[0].descriptionLocale,"en");
  assert.equal(data.shop[0].categoryLabel,categoryLabel("gemstones",resolved));
  assert.equal(data.shop[0].pricePaise,1234);
  for(const report of data.reports){
    const source=manualReports.find(r=>r.slug===report.id);
    assert.equal(report.title,source.name[resolved]);
    assert.equal(report.subtitle,source.description[resolved]);
    assert.equal(report.purchaseInApp,false); reportTitles++;
  }
  assert.ok(data.pujas.every(p=>p.bookingConfirmed===false&&p.descriptionLocale==="en"));
  const {data:feed}=await (await calendar(new Request("http://localhost/api/puja/calendar?locale="+locale))).json();
  assert.equal(feed.locale,resolved);
  assert.equal(feed.bookingAvailable,false);
  assert.deepEqual(feed.events.map(e=>e.id),base.data.events.map(e=>e.id));
  feed.events.forEach((e,i)=>{
    const original=base.data.events[i];
    assert.equal(e.name,reminderEventName(original,resolved));
    assert.equal(e.nameLocale,e.name===original.name?"en":resolved);
    calendarLabels++;
  });
}
const {shopProducts,plannedShopProducts}=require("@/lib/manual-catalogue");
const {publishOwnerStock}=require("@/lib/shop/owner-catalogue");
inventory=[...shopProducts,...plannedShopProducts].map(publishOwnerStock);
assert.equal(inventory.length,112);
for (const locale of ["en","hi","hinglish"]){
  const response=await catalog(new NextRequest("http://localhost/api/mobile/catalogue?locale="+locale));
  const {data}=await response.json();
  // The first row is the legacy test item. The inactive fixture is never returned.
  assert.deepEqual(data.shop.slice(1).map(row=>[row.id,row.pricePaise,row.path,row.title,row.subtitle]),
    inventory.map(row=>[row.id,row.unitPricePaise,"/shop/"+row.slug,row.name[locale],row.shortDescription[locale]]));
  assert.ok(data.shop.every(row=>row.id!=="private"));
}
console.log("MOBILE_PUBLIC_SHOP_PRICE_PARITY=112x3");
console.log("MOBILE_CATALOGUE_LOCALES_PASS",JSON.stringify({requestedLocales:4,reportTitles,calendarLabels,externalRequests:0}));
