import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {createRequire} from "node:module";

const require=createRequire(import.meta.url),ts=require("typescript"),React=require("react");
const {renderToStaticMarkup}=require("react-dom/server");
const results=[];
async function check(name,run){await run();results.push(name);}
const compile=file=>ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText;
const box=tag=>function FixtureBox({children,asChild,...props}){return asChild?children:React.createElement(tag,props,children);};
const state={locale:"en",user:{id:"owned-account",name:"Synthetic Person",email:"person@example.invalid",role:"USER"},authorized:true,reads:[],roles:[],reports:[],kundlis:[],flags:{}};
const stubs={
  "next/link":{__esModule:true,default:box("a")},
  "@/components/language-provider":{useLanguage:()=>({locale:["en","hi","hinglish"].includes(state.locale)?state.locale:"en"})},
  "@/components/section":{Section:box("section")},
  "@/components/ui/card":{Card:box("section"),CardContent:box("div"),CardHeader:box("header"),CardTitle:box("h2")},
  "@/components/push-preferences":{PushPreferences:()=>null},
  "@/lib/auth/roles":{requireRole:async roles=>{state.roles.push(roles);if(!state.authorized)throw Error("FORBIDDEN");return state.user;}},
  "@/lib/env":{env:new Proxy({},{get:(_,key)=>state.flags[key]??"false"})},
  "@/lib/db":{prisma:{reportRequest:{findMany:async query=>{state.reads.push({model:"reports",query});return state.reports;}},kundliReport:{findMany:async query=>{state.reads.push({model:"kundlis",query});return state.kundlis;}}}},
  "@/lib/reports/automatic-report-input":{needsOriginalGuardianConfirmation:report=>report.fixtureGuardianRequired===true}
};
const cache=new Map();
function sourceRequire(name){
  if(name==="react")return React;
  if(Object.hasOwn(stubs,name))return stubs[name];
  if(cache.has(name))return cache.get(name).exports;
  if(!name.startsWith("@/"))throw Error("Unconfigured SSR dependency "+name);
  const file=[name.slice(2)+".ts",name.slice(2)+".tsx"].find(fs.existsSync);
  assert.ok(file,"Missing source "+name);
  const compiledModule={exports:{}};cache.set(name,compiledModule);
  new Function("React","require","module","exports",compile(file))(React,sourceRequire,compiledModule,compiledModule.exports);
  return compiledModule.exports;
}
const {accountWorkspaceCopy,accountRoleLabel,accountReportStatusLabel,accountDate}=sourceRequire("@/lib/account/workspace-copy");
const {paymentStatusLabel}=sourceRequire("@/lib/payments/customer-copy");
const Profile=sourceRequire("@/app/profile/page").default;
const profileHtml=async()=>renderToStaticMarkup(await Profile());
const {sourceLoader}=await import("./qa-browser-module-loader.mjs");
globalThis.React=React;
const loadReadings=sourceLoader({
  ...stubs,"server-only":{},"lucide-react":{BookOpen:()=>null},
  "next/headers":{cookies:async()=>({get:()=>({value:state.locale})})},
  "@/components/saved-kundli-report-list":{SavedKundliReportList:()=>null}
});
const Readings=loadReadings("app/my-readings/page.tsx").default;
await check("My Readings lists owned requests and uses an owner-scoped cursor",async()=>{
  state.reports=Array.from({length:25},(_,i)=>({id:"request-"+i,reportSlug:"premium-kundli",planType:"PREMIUM",status:"READY_FOR_DELIVERY",createdAt:new Date("2026-01-01T00:00:00Z")}));
  state.reads=[];
  const first=renderToStaticMarkup(await Readings({searchParams:Promise.resolve({})}));
  assert.equal((first.match(/href="\/report-request\/success\?id=request-/g)??[]).length,24);
  assert.ok(first.includes('href="/my-readings?after=request-23"'));
  assert.ok(!first.includes('href="/api/report-requests/'));
  assert.ok(state.reads.every(({query})=>query.where.userId===state.user.id));
  state.reads=[];state.reports=[state.reports[24]];
  const next=renderToStaticMarkup(await Readings({searchParams:Promise.resolve({after:"request-23"})}));
  assert.deepEqual(state.reads.find(({model})=>model==="reports").query.cursor,{id:"request-23",userId:state.user.id});
  assert.ok(next.includes('href="/report-request/success?id=request-24"'));
  state.authorized=false;state.reads=[];
  await assert.rejects(Readings({searchParams:Promise.resolve({})}),/FORBIDDEN/);
  assert.deepEqual(state.reads,[]);state.authorized=true;
});
const baseReport={id:"downloadable",planType:"PREMIUM",createdAt:new Date("2026-11-28T19:00:00Z"),paymentStatus:"PAID",status:"READY_FOR_DELIVERY",deliveryEmail:"delivery@example.invalid",deliveryStatus:"email_sent",generatedPdfSize:42};
for(const locale of ["en","hi","hinglish"]){
  state.locale=locale;const copy=accountWorkspaceCopy(locale);
  await check(locale+" profile owns queries and translates account/report state",async()=>{
    state.reads=[];state.roles=[];state.authorized=true;
    state.reports=[baseReport,{...baseReport,id:"refunded",paymentStatus:"REFUNDED"},{...baseReport,id:"guardian",fixtureGuardianRequired:true,deliveryStatus:"auto_pending"},{...baseReport,id:"no-file",generatedPdfSize:null,deliveryStatus:"manual_review"},{...baseReport,id:"unknown",planType:"RAW_UNKNOWN_PLAN",paymentStatus:"RAW_UNKNOWN_PAYMENT",status:"RAW_UNKNOWN_STATUS",generatedPdfSize:null}];
    state.kundlis=[{id:"owned-chart",name:"Synthetic Chart",birthPlace:"Delhi",dateOfBirth:new Date("2000-01-02T00:00:00Z"),timeOfBirth:"00:15"}];
    const html=await profileHtml();
    assert.deepEqual(state.roles,[["USER","ASTROLOGER","CONSULTANT","ADMIN","SUPER_ADMIN"]]);
    const selected = keys => Object.fromEntries(keys.map(key => [key, true]));
    assert.deepEqual(state.reads, [
      {model: "reports", query: {where: {userId: "owned-account"}, orderBy: {createdAt: "desc"}, take: 10,
        select: selected(["id","createdAt","planType","status","paymentStatus","deliveryStatus","deliveryEmail","generatedPdfSize","reportSlug","concern"])}},
      {model: "kundlis", query: {where: {userId: "owned-account"}, orderBy: {createdAt: "desc"}, take: 6,
        select: selected(["id","name","birthPlace","dateOfBirth","timeOfBirth"])}},
    ]);
    for(const text of [copy.profileTitle,copy.name,copy.email,copy.ordersRequests,copy.savedHistory,copy.emailAccepted,copy.autoProcessing,copy.manualProcessing,copy.unknownStatus,accountRoleLabel("USER",locale),accountReportStatusLabel("READY_FOR_DELIVERY",locale),paymentStatusLabel("PAID",locale),accountDate(baseReport.createdAt,locale),"2000-01-02 00:15","Synthetic Person","delivery@example.invalid"])assert.ok(html.includes(text),text);
    assert.ok(!html.includes("RAW_UNKNOWN_"));
    assert.equal((html.match(/\/api\/report-requests\/[^\"]+\/download/g)??[]).length,1);
    assert.ok(html.includes('/api/report-requests/downloadable/download'));
    for(const id of ["downloadable","refunded","guardian","no-file","unknown"])assert.ok(html.includes('/report-request/success?id='+id));
  });
  await check(locale+" feature flags and empty state remain truthful",async()=>{
    state.reports=[];state.kundlis=[];state.flags={};let html=await profileHtml();
    assert.ok(html.includes(copy.noRequests));assert.ok(html.includes(copy.noSavedKundli));
    for(const href of ["/ai-membership","/expert-services","/business-workspace","/digital-packages"])assert.ok(!html.includes('href="'+href+'"'));
    state.flags={AI_CREDIT_USAGE_ENABLED:"true",EXPERT_SERVICE_INTAKE_ENABLED:"true",B2B_INTEGRATION_ENABLED:"true",DIGITAL_PACKAGE_GENERATION_ENABLED:"true"};html=await profileHtml();
    for(const text of [copy.aiMembership,copy.expertRequests,copy.businessWorkspace,copy.packageOrders])assert.ok(html.includes(text));
    state.flags={};
  });
  await check(locale+" role gate precedes private data reads",async()=>{
    state.authorized=false;state.reads=[];await assert.rejects(profileHtml,/FORBIDDEN/);assert.deepEqual(state.reads,[]);state.authorized=true;
  });
  await check(locale+" enum coverage and civil timestamp zone",()=>{
    const schema=fs.readFileSync("prisma/schema.prisma","utf8");
    const enumValues=name=>schema.match(new RegExp("enum "+name+" \\{([^}]+)\\}"))[1].split("\n").map(line=>line.trim().split(/\s/)[0]).filter(Boolean);
    for(const value of enumValues("Role"))assert.notEqual(accountRoleLabel(value,locale),copy.unknownRole);
    for(const value of enumValues("ReportRequestStatus"))assert.notEqual(accountReportStatusLabel(value,locale),copy.unknownStatus);
    assert.equal(accountRoleLabel("PRIVATE_UNKNOWN_ROLE",locale),copy.unknownRole);
    assert.equal(accountReportStatusLabel("PRIVATE_UNKNOWN_STATUS",locale),copy.unknownStatus);
    assert.equal(accountDate(new Date("invalid"),locale),copy.unknownDate);
    const previous=process.env.TZ;
    try{process.env.TZ="Pacific/Honolulu";const first=accountDate(baseReport.createdAt,locale);process.env.TZ="Asia/Tokyo";assert.equal(accountDate(baseReport.createdAt,locale),first);assert.match(first,/29.*2026.*IST$/);}
    finally{if(previous===undefined)delete process.env.TZ;else process.env.TZ=previous;}
  });
}
await check("unknown cookie falls back to English profile",async()=>{state.locale="unsupported";assert.ok((await profileHtml()).includes("My Profile"));});

if(process.argv.includes("--browser")){
  const {chromium}=require("playwright"),{expect}=require("@playwright/test");
  const modules=new Map();
  const browserStubs=new Set(["@/components/ui/button","@/components/ui/card","@/components/section","@/components/payment-history","@/components/brand-logo","@/components/astrologer-logout-button","@/lib/utils","@/lib/security/csrf","@/lib/notifications/push-client"]);
  function add(file){
    const name="@/"+file.replace(/\.tsx?$/,"");if(modules.has(name)||browserStubs.has(name))return;
    const js=compile(file);modules.set(name,js);
    for(const [,dep] of js.matchAll(/require\(["'](@\/[^"']+)["']\)/g))if(!browserStubs.has(dep)){
      const target=[dep.slice(2)+".ts",dep.slice(2)+".tsx"].find(fs.existsSync);assert.ok(target,"Missing browser source "+dep);add(target);
    }
  }
  for(const file of ["components/astrologer-navbar.tsx","app/dashboard/page.tsx","components/become-astrologer-button.tsx","components/auth-profile-menu.tsx","components/language-provider.tsx"])add(file);
  const bundle=`(()=>{
    const modules={${[...modules].map(([name,js])=>JSON.stringify(name)+":function(module,exports,require){"+js+"}").join(",")}},cache={};
    const box=tag=>function Box({children,asChild,variant,size,unoptimized,priority,...props}){return asChild?children:React.createElement(tag,props,children);};
    const router={refresh(){window.caseState.refreshes++;},push(to){window.caseState.pushes.push(to);},replace(to){window.caseState.replaces.push(to);}};
    function require(name){
      if(name==='react')return React;
      if(name==='next/navigation')return {useRouter:()=>router,usePathname:()=>window.caseState.pathname??'/fixture'};
      if(name==='next/link')return {__esModule:true,default:box('a')};
      if(name==='next/image')return {__esModule:true,default:box('img')};
      if(name==='next-auth/react')return {signOut:async options=>{window.caseState.signOuts.push(options);}};
      if(name==='lucide-react')return new Proxy({}, {get:()=>()=>null});
      if(name==='@/components/ui/button')return {Button:box('button')};
      if(name==='@/components/ui/card')return {Card:box('section'),CardContent:box('div'),CardHeader:box('header'),CardTitle:box('h2')};
      if(name==='@/components/section')return {Section:box('section')};
      if(name==='@/components/payment-history')return {PaymentHistory:()=>null};
      if(name==='@/components/brand-logo')return {BrandLogo:()=>null};
      if(name==='@/components/astrologer-logout-button')return {AstrologerLogoutButton:()=>null};
      if(name==='@/lib/utils')return {cn:(...values)=>values.filter(Boolean).join(' ')};
      if(name==='@/lib/security/csrf')return {secureFetch:(url,options)=>window.fetch(url,options)};
      if(name==='@/lib/notifications/push-client')return {disableCurrentPushDevice:async()=>{window.caseState.pushDisables++;}};
      if(cache[name])return cache[name].exports;if(!modules[name])throw Error('Unconfigured browser dependency '+name);
      const loaded={exports:{}};cache[name]=loaded;modules[name](loaded,loaded.exports,require);return loaded.exports;
    }
    window.testRequire=require;let root;
    function LocaleControl(){window.changeLocale=require('@/components/language-provider').useLanguage().setLocale;return null;}
    window.mountCase=input=>{
      if(root)root.unmount();document.cookie='naksharix-language='+input.locale+'; path=/';localStorage.setItem('naksharix-language',input.locale);
      window.caseState={...input,requests:[],refreshes:0,pushes:[],replaces:[],signOuts:[],pushDisables:0};
      window.fetch=async(url,options={})=>{
        const state=window.caseState,method=options.method??'GET';state.requests.push({url,method,body:options.body?JSON.parse(options.body):null});
        if(url==='/api/auth/me'&&method==='GET')return new Response(JSON.stringify({data:{user:state.user??null}}),{status:200});
        if(url==='/api/astrologer/become'&&method==='POST')return new Response(JSON.stringify(state.response??{error:'UNTRUSTED_PROVIDER_DETAIL'}),{status:state.status??500});
        if(url==='/api/auth/logout'&&method==='POST')return new Response(JSON.stringify({data:{loggedOut:true}}),{status:200});
        throw Error('Unexpected fixture request '+method+' '+url);
      };
      root=ReactDOM.createRoot(document.getElementById('root'));
      const Component=require(input.entry)[input.component??'default'];
      root.render(React.createElement(require('@/components/language-provider').LanguageProvider,{initialLocale:input.locale},React.createElement(React.Fragment,null,React.createElement(LocaleControl),React.createElement(Component,input.props??{}))));
    };
  })()`;
  const browser=await chromium.launch({headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
  const page=await browser.newPage(),errors=[],external=[];
  page.on("pageerror",error=>errors.push(error.message));
  try{
    await page.route("**/*",route=>{const url=route.request().url();if(url==="http://localhost/")return route.fulfill({contentType:"text/html",body:'<!doctype html><html><body><main id="root"></main></body></html>'});external.push(url);return route.abort();});
    await page.goto("http://localhost/");
    await page.addScriptTag({path:path.join(path.dirname(require.resolve("react/package.json")),"umd/react.development.js")});
    await page.addScriptTag({path:path.join(path.dirname(require.resolve("react-dom/package.json")),"umd/react-dom.development.js")});
    await page.addScriptTag({content:bundle});
    const user={id:"synthetic-user",name:"Synthetic Person",role:"USER",effectiveRole:"USER"};
    const mount=input=>page.evaluate(value=>window.mountCase(value),input);
    for(const locale of ["en","hi","hinglish"]){
      const copy=accountWorkspaceCopy(locale);
      await check(locale+" provider navigation and drawer labels",async()=>{
        await mount({entry:"@/components/astrologer-navbar",component:"AstrologerNavbar",locale,user:{...user,role:"ASTROLOGER",effectiveRole:"ASTROLOGER"},pathname:"/astrologer/profile"});
        await expect(page.getByRole("complementary",{name:copy.sidebarLabel,exact:true})).toHaveAttribute("id","astrologer-side-navigation");
        await expect(page.getByRole("navigation",{name:copy.sectionsLabel})).toBeVisible();
        await expect(page.getByRole("link",{name:copy.myProfile,exact:true})).toHaveAttribute("href","/astrologer/profile");
        await expect(page.getByRole("link",{name:copy.myProfile,exact:true})).toHaveAttribute("aria-current","page");
        for(const name of [copy.todayBookings,copy.upcomingBookings,copy.pendingRequests,copy.completedSessions,copy.availability,copy.writtenServices,copy.reportDrafts,copy.reviews,copy.earningsOverview,copy.payoutRequests])await expect(page.getByRole("link",{name,exact:true})).toBeVisible();
        await page.getByRole("button",{name:copy.openNavigation,exact:true}).click();
        await expect(page.getByRole("button",{name:copy.closeNavigation,exact:true})).toHaveAttribute("aria-expanded","true");
        await page.keyboard.press("Escape");await expect(page.getByRole("button",{name:copy.openNavigation,exact:true})).toHaveAttribute("aria-expanded","false");
      });
      await check(locale+" dashboard labels and user actions",async()=>{
        await mount({entry:"@/app/dashboard/page",locale,user});
        await expect(page.getByRole("heading",{name:copy.accountWorkspace,exact:true})).toBeVisible();
        await expect(page.getByRole("button",{name:copy.becomeAstrologer,exact:true})).toBeVisible();
        assert.equal(await page.getByRole("link",{name:copy.open,exact:true}).count(),9);
        assert.equal(await page.getByText(copy.comingSoon,{exact:true}).count(),3);
        const next=locale==="en"?"hi":"en";await page.evaluate(value=>window.changeLocale(value),next);
        await expect(page.getByRole("heading",{name:accountWorkspaceCopy(next).accountWorkspace,exact:true})).toBeVisible();
        assert.equal((await page.evaluate(()=>window.caseState.requests.filter(row=>row.method!=="GET"))).length,0);
      });
      await check(locale+" dashboard professional role behavior",async()=>{
        await mount({entry:"@/app/dashboard/page",locale,user:{...user,role:"ASTROLOGER",effectiveRole:"ASTROLOGER"}});
        await expect.poll(()=>page.evaluate(()=>window.caseState.replaces)).toEqual(["/astrologer/dashboard"]);
        await mount({entry:"@/app/dashboard/page",locale,user:{...user,role:"CONSULTANT",effectiveRole:"CONSULTANT"}});
        await expect(page.getByRole("heading",{name:copy.consultationHold,exact:true})).toBeVisible();
        assert.equal(await page.getByRole("button",{name:copy.becomeAstrologer,exact:true}).count(),0);
        assert.equal(await page.getByRole("link",{name:copy.open,exact:true}).count(),0);
      });
      for(const [status,key] of [[401,"onboardingSignIn"],[403,"onboardingForbidden"],[409,"onboardingConflict"],[422,"onboardingInvalid"],[500,"onboardingFailed"]])await check(locale+" onboarding "+status+" localized failure",async()=>{
        await mount({entry:"@/components/become-astrologer-button",component:"BecomeAstrologerButton",locale,user,status});
        await page.getByRole("button",{name:copy.becomeAstrologer,exact:true}).click();
        await expect(page.getByText(copy[key],{exact:true})).toBeVisible();
        assert.ok(!(await page.locator("body").innerText()).includes("UNTRUSTED_PROVIDER_DETAIL"));
        assert.deepEqual(await page.evaluate(()=>window.caseState.requests.filter(row=>row.method==="POST")),[{url:"/api/astrologer/become",method:"POST",body:{role:"ASTROLOGER"}}]);
        assert.deepEqual(await page.evaluate(()=>window.caseState.pushes),[]);
      });
      await check(locale+" onboarding continuation and account eligibility unchanged",async()=>{
        await mount({entry:"@/components/become-astrologer-button",component:"BecomeAstrologerButton",locale,user,status:200,response:{data:{redirectTo:"/astrologer/profile"}}});
        await page.getByRole("button",{name:copy.becomeAstrologer,exact:true}).click();
        await expect.poll(()=>page.evaluate(()=>window.caseState.pushes)).toEqual(["/astrologer/profile"]);
        for(const restricted of [{...user,role:"ADMIN",isAdminLogin:true},{...user,effectiveRole:"ASTROLOGER"},null]){
          await mount({entry:"@/components/become-astrologer-button",component:"BecomeAstrologerButton",locale,user:restricted});
          await expect.poll(()=>page.evaluate(()=>window.caseState.requests.length)).toBe(1);
          assert.equal(await page.getByRole("button",{name:copy.becomeAstrologer,exact:true}).count(),0);
          assert.equal((await page.evaluate(()=>window.caseState.requests.filter(row=>row.method==="POST"))).length,0);
        }
      });
      await check(locale+" account menu locale, role links and keyboard",async()=>{
        await mount({entry:"@/components/auth-profile-menu",component:"AuthProfileMenu",locale,user:{...user,role:"ASTROLOGER",effectiveRole:"ASTROLOGER"},props:{showGalleryLabel:true}});
        const accessibleName = `${copy.myAccount} — ${copy.accountMenu} ${user.name}`;
        const trigger = page.getByRole("button", {name: accessibleName, exact: true});
        await trigger.click();
        await expect(page.getByRole("menu",{name:copy.accountNavigation,exact:true})).toBeVisible();
        await expect(page.getByRole("menuitem",{name:copy.astrologerDashboard,exact:true})).toHaveAttribute("href","/astrologer/dashboard");
        await expect(page.getByRole("menuitem",{name:copy.professionalProfile,exact:true})).toHaveAttribute("href","/astrologer/profile");
        await expect(page.getByRole("menuitem",{name:copy.astrologerDashboard,exact:true})).toBeFocused();
        await page.keyboard.press("End");await expect(page.locator('[role="menuitem"]').last()).toBeFocused();
        await page.keyboard.press("Home");await expect(page.locator('[role="menuitem"]').first()).toBeFocused();
        await page.keyboard.press("Escape");await expect(trigger).toBeFocused();await expect(trigger).toHaveAttribute("aria-expanded","false");
        await expect(page.getByText(copy.myAccount,{exact:true})).toBeVisible();
      });
      await check(locale+" account unknown role has no raw enum or professional access link",async()=>{
        await mount({entry:"@/components/auth-profile-menu",component:"AuthProfileMenu",locale,user:{...user,role:"RAW_UNKNOWN_ROLE",effectiveRole:"RAW_UNKNOWN_ROLE"}});
        await page.getByRole("button",{name:copy.accountMenu+" Synthetic Person",exact:true}).click();
        await expect(page.getByText(copy.unknownRole,{exact:true})).toBeVisible();
        assert.ok(!(await page.locator("body").innerText()).includes("RAW_UNKNOWN_ROLE"));
        assert.equal(await page.locator('a[href="/astrologer/dashboard"]').count(),0);
      });
    }
    await check("browser fixture has no uncaught errors or external requests",()=>{assert.deepEqual(errors,[]);assert.deepEqual(external,[]);});
  }finally{await browser.close();}
}
const report={passed:results.length,cases:results,browser:process.argv.includes("--browser"),scope:"Actual profile SSR, account locale/status helpers and optional mounted React account/navigation/dashboard controls. Isolated identity, persistence and provider adapters; no real account mutation, inbox acceptance or independent language review."};
if(process.env.NAKSHARIX_ACCOUNT_WORKSPACE_QA_OUTPUT)fs.writeFileSync(process.env.NAKSHARIX_ACCOUNT_WORKSPACE_QA_OUTPUT,JSON.stringify(report,null,2)+"\n");
console.log("ACCOUNT_WORKSPACE_PASS "+JSON.stringify({passed:report.passed,browser:report.browser,scope:report.scope}));
