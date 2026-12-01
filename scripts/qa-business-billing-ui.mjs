import assert from "node:assert/strict";
import {readFileSync,existsSync,writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import path from "node:path";
const require=createRequire(import.meta.url),ts=require("typescript"),{chromium}=require("playwright"),{expect}=require("@playwright/test");
const root=process.cwd(),modules=new Map();
const external=new Set(["react","@/components/ui/button","@/lib/security/csrf","next/navigation"]);
function locate(spec,from){
 if(external.has(spec))return "external:"+spec;
 if(spec.startsWith("@/")){const target=path.join(root,spec.slice(2));for(const file of [target,target+".ts",target+".tsx"]){if(existsSync(file))return file;}throw Error("Missing "+spec);}
 return createRequire(from).resolve(spec);
}
function bundle(file){
 if(file.startsWith("external:")||modules.has(file))return;
 const raw=readFileSync(file,"utf8"),source=/\.(?:tsx?|mjs)$/.test(file)?ts.transpileModule(raw,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText:raw;
 const item={source,deps:{}};modules.set(file,item);
 for(const match of source.matchAll(/\brequire\(["']([^"']+)["']\)/g)){const target=locate(match[1],file);item.deps[match[1]]=target;bundle(target);}
}
const entry=path.join(root,"components/business-billing-drafts.tsx"),provider=path.join(root,"components/language-provider.tsx"),copy=path.join(root,"lib/business-integrations/billing-copy.ts");
for(const file of [entry,provider,copy])bundle(file);
const definitions=[...modules].map(([id,item])=>JSON.stringify(id)+":{deps:"+JSON.stringify(item.deps)+",run:function(module,exports,require){"+item.source+"}}").join(",");
const js=`(()=>{
 const modules={${definitions}},cache={};
 const external={react:React,'@/components/ui/button':{Button:({variant,size,...props})=>React.createElement('button',props,props.children)},'@/lib/security/csrf':{secureFetch:(url,options)=>window.fetch(url,options)},'next/navigation':{usePathname:()=>'/business-workspace',useRouter:()=>({refresh(){},push(){}})}};
 function load(id){if(id.startsWith('external:'))return external[id.slice(9)];if(cache[id])return cache[id].exports;const item=modules[id];if(!item)throw Error('Unconfigured browser module '+id);const module={exports:{}};cache[id]=module;item.run(module,module.exports,name=>load(item.deps[name]));return module.exports;}
 let root;
 window.mountBilling=input=>{
  if(root)root.unmount();
  localStorage.setItem('naksharix-language',input.locale);document.cookie='naksharix-language='+input.locale+'; path=/';
  window.billingState={...input,requests:[],pending:[],download:null};
  window.fetch=async(url,options={})=>{const state=window.billingState,method=options.method??'GET';state.requests.push({url,method,body:options.body?JSON.parse(options.body):null});if(method==='GET'){if(state.deferGet)return new Promise(resolve=>state.pending.push(resolve));return new Response(JSON.stringify(state.registry),{status:200});}if(state.networkError)throw Error('PRIVATE_NETWORK');await new Promise(resolve=>setTimeout(resolve,10));return new Response(JSON.stringify(state.response),{status:state.status??201});};
  URL.createObjectURL=blob=>{window.billingState.download=blob;return 'blob:synthetic-billing-draft';};URL.revokeObjectURL=()=>{};HTMLAnchorElement.prototype.click=function(){};
  root=ReactDOM.createRoot(document.getElementById('root'));
  root.render(React.createElement(load(${JSON.stringify(provider)}).LanguageProvider,{initialLocale:input.locale},React.createElement(load(${JSON.stringify(entry)}).BusinessBillingDrafts,{tenantId:'tenant',periods:['2099-12','2020-01'],active:input.active!==false})));
 };
 window.billingCopy=locale=>load(${JSON.stringify(copy)}).businessBillingCopy[locale];
})();`;
console.log("BILLING_UI_STAGE bundled",modules.size);
const browser=await chromium.launch({headless:true,args:["--no-sandbox"],timeout:30_000});
console.log("BILLING_UI_STAGE browser ready");
const page=await browser.newPage(),pageErrors=[],passed=[];
page.on("pageerror",error=>{pageErrors.push(error.message);console.log("BILLING_UI_PAGE_ERROR",error.message);});
page.setDefaultTimeout(10_000);
await page.route("**/*",route=>route.request().url()==="http://billing.fixture.test/"?route.fulfill({contentType:"text/html",body:'<!doctype html><html><body><main id="root"></main></body></html>'}):route.abort());
const draft={id:"draft",tenantId:"tenant",period:"2020-01",reference:"B2B-DRAFT-2020-01-"+"a".repeat(64),status:"DRAFT_BLOCKED",tenantDisplayName:"Synthetic Tenant",contractReference:"SYNTHETIC-NO-CONTRACT",currency:"INR",attemptedUnits:5,completedUnits:3,failedUnits:2,usageCallCount:3,unitPricePaise:125,subtotalPaise:"375",taxAmountPaise:null,totalPaise:null,snapshotHash:"b".repeat(64),linkedPaymentId:null,blockers:["COMMERCIAL_TERMS_UNAPPROVED","TAX_CONFIGURATION_UNAPPROVED","COLLECTION_DISABLED"],issuedInvoice:false,collectionEnabled:false,referenceOnly:true,createdAt:"2020-02-01T00:00:00.000Z"};
async function mount(locale,extra={}){await page.evaluate(input=>window.mountBilling(input),{locale,registry:{data:{enabled:true,drafts:[]}},response:{data:{created:true,draft}},...extra});const c=await page.evaluate(value=>window.billingCopy(value),locale);await expect(page.getByRole("heading",{name:c.title,exact:true})).toBeVisible();await expect(page.getByText(c.loading,{exact:true})).toHaveCount(0);return c;}
async function submit(c){await page.getByLabel(c.period,{exact:true}).selectOption("2020-01");await page.getByRole("button",{name:c.prepare,exact:true}).click();}
async function test(name,fn){await fn();passed.push(name);console.log("BILLING_UI_PASS",name);}
try{
 await page.goto("http://billing.fixture.test/");
 console.log("BILLING_UI_STAGE fixture loaded");
 await page.addScriptTag({path:path.join(path.dirname(require.resolve("react/package.json")),"umd/react.development.js")});
 await page.addScriptTag({path:path.join(path.dirname(require.resolve("react-dom/package.json")),"umd/react-dom.development.js")});
 await page.addScriptTag({content:js});
 console.log("BILLING_UI_STAGE component loaded");
 for(const locale of ["en","hi","hinglish"]){
  await test(locale+" confirmed draft and duplicate-submit guard",async()=>{const c=await mount(locale);await expect(page.getByText(c.disclosure,{exact:true})).toBeVisible();await expect(page.getByRole("option",{name:"2099-12",exact:true})).toHaveCount(0);await page.getByLabel(c.period,{exact:true}).selectOption("2020-01");await page.locator("form").evaluate(form=>{form.requestSubmit();form.requestSubmit();});await expect(page.getByText(c.saved,{exact:true})).toBeVisible();assert.equal(await page.evaluate(()=>window.billingState.requests.filter(item=>item.method==='POST').length),1);assert.deepEqual(await page.evaluate(()=>window.billingState.requests.find(item=>item.method==='POST').body),{tenantId:"tenant",period:"2020-01"});await expect(page.getByText(c.tax,{exact:true})).toBeVisible();await page.getByRole("button",{name:c.download,exact:true}).click();const downloaded=await page.evaluate(async()=>JSON.parse(await window.billingState.download.text()));assert.equal(downloaded.issuedInvoice,false);assert.equal(downloaded.taxAmountPaise,null);assert.equal(downloaded.collectionEnabled,false);});
  for(const [name,changed] of [["missing response",null],["foreign tenant",{...draft,tenantId:"other"}],["invented total",{...draft,totalPaise:375}],["wrong subtotal",{...draft,subtotalPaise:"999"}]])await test(locale+" refuses "+name,async()=>{const c=await mount(locale,{response:{data:{created:true,draft:changed}}});await submit(c);await expect(page.getByText(c.unconfirmed,{exact:true})).toBeVisible();await expect(page.getByText(c.saved,{exact:true})).toHaveCount(0);await expect(page.getByRole("button",{name:c.download,exact:true})).toHaveCount(0);});
  await test(locale+" localized unsettled failure",async()=>{const c=await mount(locale,{status:409,response:{error:"PRIVATE_ERROR",details:{billingCode:"USAGE_UNSETTLED"}}});await submit(c);await expect(page.getByText(c.USAGE_UNSETTLED,{exact:true})).toBeVisible();await expect(page.getByText("PRIVATE_ERROR",{exact:true})).toHaveCount(0);});
  await test(locale+" disabled gate and inactive contracts keep read-only drafts",async()=>{let c=await mount(locale,{registry:{data:{enabled:false,drafts:[draft]}}});await expect(page.getByRole("button",{name:c.prepare,exact:true})).toHaveCount(0);await expect(page.getByRole("button",{name:c.download,exact:true})).toBeVisible();c=await mount(locale,{active:false,registry:{data:{enabled:true,drafts:[draft]}}});await expect(page.getByRole("button",{name:c.prepare,exact:true})).toHaveCount(0);});
  await test(locale+" late refresh cannot overwrite confirmed draft",async()=>{const c=await mount(locale);await page.evaluate(()=>{window.billingState.deferGet=true;});await page.getByRole("button",{name:c.refresh,exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.billingState.pending.length)).toBe(1);await submit(c);await expect(page.getByText(c.saved,{exact:true})).toBeVisible();await page.evaluate(()=>{window.billingState.pending[0](new Response(JSON.stringify({data:{enabled:true,drafts:[]}}),{status:200}));});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await expect(page.getByRole("button",{name:c.download,exact:true})).toBeVisible();});
 }
 assert.deepEqual(pageErrors,[]);
 const result={result:"BILLING_UI_PASS",passed:passed.length,cases:passed,pageErrors,scope:"Actual mounted React component/locale/validation; isolated transport and basic button primitive; no provider or independent native-language acceptance"};
 if(process.env.BILLING_UI_OUTPUT)writeFileSync(process.env.BILLING_UI_OUTPUT,JSON.stringify(result,null,2));
 console.log(JSON.stringify(result));
}finally{await browser.close();}
