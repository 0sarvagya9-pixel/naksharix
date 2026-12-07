import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module,{createRequire} from "node:module";
import {randomUUID} from "node:crypto";
const url=new URL(process.env.DATABASE_URL??"postgresql://invalid/invalid");
assert.equal(process.env.CI,"true");assert.notEqual(process.env.VERCEL_ENV,"production");assert.equal(process.env.EMAIL_PROVIDER,"disabled");
assert.ok(["localhost","127.0.0.1"].includes(url.hostname)&&url.port==="5432"&&["/naksharix","/naksharix_r30"].includes(url.pathname)&&url.username==="postgres","DISPOSABLE_BILLING_DB_ONLY");
process.env.NODE_ENV="test";process.env.B2B_INTEGRATION_ENABLED="true";process.env.B2B_BILLING_DRAFTS_ENABLED="true";
let externalRequests=0;globalThis.fetch=async()=>{externalRequests++;throw Error("EXTERNAL_NETWORK_FORBIDDEN");};
const require=createRequire(import.meta.url),ts=require("typescript"),resolve=Module._resolveFilename,load=Module._load;
let currentUser=null,currentAdmin=null,rateLimited=false;
Module._resolveFilename=function(name,...args){return resolve.call(this,name.startsWith("@/")?path.resolve(name.slice(2)):name,...args);};
Module._load=function(name,...args){
 if(name==="server-only")return {};
 if(name==="@/lib/auth/jwt")return {getCurrentUser:async()=>currentUser};
 if(name==="@/lib/auth/roles")return {getAdminApiUser:async()=>currentAdmin};
 if(name==="@/lib/security/rate-limit")return {sharedRateLimitResponse:async()=>rateLimited?new Response('{}',{status:429}):null};
 if(name==="@/lib/monitoring/logger")return {logger:{error:()=>{}}};
 return load.call(this,name,...args);
};
require.extensions[".ts"]=(module,file)=>module._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);
const {prisma}=require("@/lib/db"),{env}=require("@/lib/env"),billing=require("@/lib/business-integrations/billing"),ledger=require("@/lib/business-integrations/ledger");
const route=require("@/app/api/business-workspace/billing/route"),adminRoute=require("@/app/api/admin/business-integrations/billing/route"),{middleware}=require("@/middleware"),{NextRequest}=require("next/server");
const {billingDraftViewSchema}=require("@/lib/business-integrations/billing-contract");
const run=randomUUID(),users=[],passed=[];
async function test(name,fn){await fn();passed.push(name);console.log("BILLING_RUNTIME_PASS",name);}
const now=new Date(),period=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-1,1)).toISOString().slice(0,7),currentPeriod=now.toISOString().slice(0,7);
const expires=new Date(now.getTime()+45*86400000);
async function makeUser(suffix,role="USER"){const user=await prisma.user.create({data:{email:`r30-${run}-${suffix}@example.invalid`,name:"Synthetic R30 "+suffix,role,emailVerified:now}});users.push(user.id);return user;}
async function makeTenant(owner,admin,suffix,month=period){
 const tenant=await prisma.businessTenant.create({data:{ownerUserId:owner.id,displayName:"Synthetic billing tenant "+suffix,brandName:"Synthetic only",contractReference:"SYNTHETIC-R30-"+run+suffix,approvedById:admin.id,contractExpiresAt:expires,monthlyUnitLimit:1000,unitPricePaise:999,scopes:["panchang"]}});
 await prisma.businessUsageMonth.create({data:{tenantId:tenant.id,period:month,attemptedUnits:5,completedUnits:3,failedUnits:2,unitPricePaise:125}});
 await prisma.businessUsageCall.createMany({data:[{state:"COMPLETED",units:2},{state:"COMPLETED",units:1},{state:"FAILED",units:2}].map((call,i)=>({...call,tenantId:tenant.id,period:month,requestId:randomUUID(),keyId:"synthetic-key",scope:i===1?"panchang":"matching",finishedAt:now}))});
 return tenant;
}
const req=(body,locale="en",method="POST",target="/api/business-workspace/billing")=>new Request("http://localhost"+target,{method,headers:{"Content-Type":"application/json",cookie:"naksharix-language="+locale},body:JSON.stringify(body)});
const rejectCode=(code)=>error=>error.code===code;
try{
 const admin=await makeUser("admin","SUPER_ADMIN"),owner=await makeUser("owner"),other=await makeUser("other"),ordinaryAdmin=await makeUser("ordinary-admin","ADMIN");
 const tenant=await makeTenant(owner,admin,"main"),input={tenantId:tenant.id,period};
 currentUser=owner;currentAdmin=admin;
 await test("reviewed migration and immutable guard are present",async()=>assert.equal(await billing.businessBillingSchemaReady(),true));
 await test("default-off admission remains fail closed",async()=>{env.B2B_INTEGRATION_ENABLED="false";await assert.rejects(()=>billing.prepareBusinessBillingDraft(owner.id,input),rejectCode("UNAVAILABLE"));env.B2B_INTEGRATION_ENABLED="true";env.B2B_BILLING_DRAFTS_ENABLED="false";await assert.rejects(()=>billing.prepareBusinessBillingDraft(owner.id,input),rejectCode("UNAVAILABLE"));env.B2B_BILLING_DRAFTS_ENABLED="true";assert.equal(await prisma.businessBillingDraft.count(),0);});
 await test("ownership denies foreign draft creation and listing",async()=>{await assert.rejects(()=>billing.prepareBusinessBillingDraft(other.id,input),rejectCode("NOT_FOUND"));await assert.rejects(()=>billing.ownedBillingDrafts(other.id,tenant.id),rejectCode("NOT_FOUND"));});
 await test("current and future periods cannot be frozen",async()=>{await assert.rejects(()=>billing.prepareBusinessBillingDraft(owner.id,{...input,period:currentPeriod}),rejectCode("PERIOD_OPEN"));await assert.rejects(()=>billing.prepareBusinessBillingDraft(owner.id,{...input,period:"2099-12"}),rejectCode("PERIOD_OPEN"));});
 let draft;
 await test("twelve concurrent retries create one immutable period snapshot",async()=>{const result=await Promise.all(Array.from({length:12},()=>billing.prepareBusinessBillingDraft(owner.id,input)));assert.equal(result.filter(item=>item.created).length,1);assert.equal(new Set(result.map(item=>item.draft.id)).size,1);draft=result[0].draft;assert.equal(draft.subtotalPaise,"375");assert.equal(draft.unitPricePaise,125);assert.equal(draft.completedUnits,3);assert.equal(draft.failedUnits,2);assert.equal(draft.taxAmountPaise,null);assert.equal(draft.totalPaise,null);assert.equal(draft.issuedInvoice,false);assert.equal(draft.collectionEnabled,false);assert.equal(billingDraftViewSchema.safeParse(draft).success,true);});
 await test("later tenant rate/name changes cannot rewrite a past draft",async()=>{await prisma.businessTenant.update({where:{id:tenant.id},data:{unitPricePaise:500,displayName:"Changed later"}});const again=await billing.prepareBusinessBillingDraft(owner.id,input);assert.equal(again.created,false);assert.deepEqual(again.draft,draft);});
 await test("SQL rejects immutable snapshot modification",async()=>{await assert.rejects(()=>prisma.businessBillingDraft.update({where:{id:draft.id},data:{subtotalPaise:376n}}));assert.equal((await prisma.businessBillingDraft.findUniqueOrThrow({where:{id:draft.id}})).subtotalPaise,375n);});
 await test("new drafts create no payment, invoice or subscription",async()=>{for(const model of [prisma.payment,prisma.invoice,prisma.subscription])assert.equal(await model.count({where:{userId:{in:users}}}),0);});
 const unsettled=await makeTenant(owner,admin,"unsettled");
 await prisma.businessUsageCall.create({data:{tenantId:unsettled.id,requestId:randomUUID(),period,keyId:"synthetic",scope:"panchang",units:1}});
 await prisma.businessUsageMonth.update({where:{tenantId_period:{tenantId:unsettled.id,period}},data:{attemptedUnits:6}});
 await test("pending reservation blocks the real database snapshot",async()=>await assert.rejects(()=>billing.prepareBusinessBillingDraft(owner.id,{tenantId:unsettled.id,period}),rejectCode("USAGE_UNSETTLED")));
 await test("completion and snapshot serialize on the same tenant lock",async()=>{
  let locked;const ready=new Promise(resolve=>{locked=resolve;});
  const finish=prisma.$transaction(async tx=>{await ledger.lockBusinessTenant(tx,unsettled.id);locked();await new Promise(resolve=>setTimeout(resolve,50));await tx.businessUsageCall.updateMany({where:{tenantId:unsettled.id,state:"RESERVED"},data:{state:"FAILED",finishedAt:now}});await tx.businessUsageMonth.update({where:{tenantId_period:{tenantId:unsettled.id,period}},data:{failedUnits:3}});});
  await ready;const result=await Promise.all([finish,billing.prepareBusinessBillingDraft(owner.id,{tenantId:unsettled.id,period})]);assert.equal(result[1].draft.failedUnits,3);assert.equal(result[1].draft.subtotalPaise,"375");
 });
 const abandoned=await makeTenant(owner,admin,"abandoned");
 const abandonedId=randomUUID();
 await prisma.businessUsageCall.create({data:{tenantId:abandoned.id,requestId:abandonedId,period,keyId:"synthetic-abandoned",scope:"chart-pdf",units:2,createdAt:new Date(now.getTime()-ledger.BUSINESS_RESERVATION_MAX_AGE_MS-1000)}});
 await prisma.businessUsageMonth.update({where:{tenantId_period:{tenantId:abandoned.id,period}},data:{attemptedUnits:7}});
 await test("expired reservation recovers exactly once without making it billable",async()=>{
  const result=await Promise.all(Array.from({length:6},()=>billing.prepareBusinessBillingDraft(owner.id,{tenantId:abandoned.id,period})));
  assert.equal(result.filter(r=>r.created).length,1);
  assert.equal(new Set(result.map(r=>r.draft.id)).size,1);
  const snapshot=result[0].draft;
  assert.deepEqual([snapshot.attemptedUnits,snapshot.completedUnits,snapshot.failedUnits,snapshot.usageCallCount,snapshot.subtotalPaise],[7,3,4,4,"375"]);
  const recovered=await prisma.businessUsageCall.findUniqueOrThrow({where:{tenantId_requestId:{tenantId:abandoned.id,requestId:abandonedId}}});
  assert.equal(recovered.state,"FAILED");assert.ok(recovered.finishedAt);
  assert.equal(await ledger.finishBusinessCalculation(abandoned.id,abandonedId,true),false);
  const usage=await prisma.businessUsageMonth.findUniqueOrThrow({where:{tenantId_period:{tenantId:abandoned.id,period}}});
  assert.deepEqual([usage.attemptedUnits,usage.completedUnits,usage.failedUnits],[7,3,4]);
 });
 const inconsistent=await makeTenant(owner,admin,"inconsistent");await prisma.businessUsageMonth.update({where:{tenantId_period:{tenantId:inconsistent.id,period}},data:{completedUnits:4,failedUnits:1}});
 await test("inconsistent call and month aggregates are rejected",async()=>await assert.rejects(()=>billing.prepareBusinessBillingDraft(owner.id,{tenantId:inconsistent.id,period}),rejectCode("USAGE_MISMATCH")));
 for(const state of ["REVOKED","EXPIRED"]){const inactive=await makeTenant(owner,admin,state);await prisma.businessTenant.update({where:{id:inactive.id},data:state==="REVOKED"?{status:"REVOKED"}:{contractExpiresAt:new Date(now.getTime()-1)}});await test(state+" tenant cannot prepare a new draft",async()=>await assert.rejects(()=>billing.prepareBusinessBillingDraft(owner.id,{tenantId:inactive.id,period}),rejectCode("INACTIVE_TENANT")));}
 await test("contract expiry is rechecked after waiting for the tenant lock",async()=>{
  const expiring=await makeTenant(owner,admin,"expiry-race");
  let locked;const ready=new Promise(resolve=>{locked=resolve;});
  const blocker=prisma.$transaction(async tx=>{await ledger.lockBusinessTenant(tx,expiring.id);await tx.businessTenant.update({where:{id:expiring.id},data:{contractExpiresAt:new Date(Date.now()+50)}});locked();await new Promise(resolve=>setTimeout(resolve,100));});
  await ready;
  const rejected=assert.rejects(()=>billing.prepareBusinessBillingDraft(owner.id,{tenantId:expiring.id,period}),rejectCode("INACTIVE_TENANT"));
  await Promise.all([blocker,rejected]);assert.equal(await prisma.businessBillingDraft.count({where:{tenantId:expiring.id}}),0);
 });
 const referenceMetadata={businessBillingDraftId:draft.id,businessTenantId:tenant.id,businessUsagePeriod:period,businessSubtotalPaise:"375"};
 async function payment(patch={}){return prisma.payment.create({data:{userId:owner.id,provider:"RAZORPAY",purpose:"SUBSCRIPTION",status:"PENDING",amount:"3.75",currency:"INR",metadata:referenceMetadata,...patch}});}
 const foreign=await payment({userId:other.id});
 await test("foreign account payment rejected by service and ownership FK",async()=>{await assert.rejects(()=>billing.linkBusinessBillingReference(admin.id,{draftId:draft.id,paymentId:foreign.id}),rejectCode("INVALID_REFERENCE"));await assert.rejects(()=>prisma.businessBillingDraft.update({where:{id:draft.id},data:{linkedPaymentId:foreign.id}}),error=>String(error).includes("BusinessBillingDraft_payment_owner_fkey"));});
 for(const [name,patch] of [["untagged consumer payment",{metadata:{}}],["wrong tenant",{metadata:{...referenceMetadata,businessTenantId:"foreign"}}],["wrong period",{metadata:{...referenceMetadata,businessUsagePeriod:"2000-01"}}],["wrong subtotal",{metadata:{...referenceMetadata,businessSubtotalPaise:"1"}}],["report purchase",{purpose:"KUNDLI_REPORT"}],["foreign currency",{currency:"USD"}]]){const p=await payment(patch);await test(name+" cannot be linked",async()=>await assert.rejects(()=>billing.linkBusinessBillingReference(admin.id,{draftId:draft.id,paymentId:p.id}),rejectCode("INVALID_REFERENCE")));}
 for(const [name,patch] of [["lower amount",{amount:"3.74"}],["higher amount",{amount:"3.76"}],...["FAILED","REFUNDED","ADMIN_BYPASS","FREE"].map(status=>[status+" payment",{status}])]){const p=await payment(patch);await test(name+" cannot be linked",async()=>await assert.rejects(()=>billing.linkBusinessBillingReference(admin.id,{draftId:draft.id,paymentId:p.id}),rejectCode("INVALID_REFERENCE")));}
 const foreignSubscription=await prisma.subscription.create({data:{userId:other.id,plan:"PREMIUM",status:"ACTIVE",provider:"RAZORPAY",currentPeriodStart:now,currentPeriodEnd:expires}}),badSubscriptionPayment=await payment({subscriptionId:foreignSubscription.id});
 await test("existing foreign-owned subscription relation cannot cross into tenant billing",async()=>await assert.rejects(()=>billing.linkBusinessBillingReference(admin.id,{draftId:draft.id,paymentId:badSubscriptionPayment.id}),rejectCode("INVALID_REFERENCE")));
 const foreignInvoicePayment=await payment();await prisma.invoice.create({data:{userId:other.id,paymentId:foreignInvoicePayment.id,number:"SYNTHETIC-R30-"+run,taxAmount:0}});
 await test("existing foreign-owned invoice relation cannot cross into tenant billing",async()=>await assert.rejects(()=>billing.linkBusinessBillingReference(admin.id,{draftId:draft.id,paymentId:foreignInvoicePayment.id}),rejectCode("INVALID_REFERENCE")));
 const subscription=await prisma.subscription.create({data:{userId:owner.id,plan:"PREMIUM",status:"TRIALING",provider:"RAZORPAY",currentPeriodStart:now,currentPeriodEnd:expires}}),linked=await payment({subscriptionId:subscription.id});
 await test("coherent tagged reference binds idempotently without payment or subscription mutation",async()=>{const before=await prisma.payment.findUniqueOrThrow({where:{id:linked.id}});const results=await Promise.all(Array.from({length:6},()=>billing.linkBusinessBillingReference(admin.id,{draftId:draft.id,paymentId:linked.id})));assert.ok(results.every(row=>row.linkedPaymentId===linked.id&&row.status==="DRAFT_BLOCKED"&&row.totalPaise===null));const replay=await adminRoute.PATCH(req({draftId:draft.id,paymentId:linked.id},"en","PATCH","/api/admin/business-integrations/billing"));assert.equal(replay.status,200);assert.equal(replay.headers.get("cache-control"),"private, no-store");assert.equal((await replay.json()).data.draft.linkedPaymentId,linked.id);assert.deepEqual(await prisma.payment.findUniqueOrThrow({where:{id:linked.id}}),before);assert.equal((await prisma.subscription.findUniqueOrThrow({where:{id:subscription.id}})).status,"TRIALING");assert.equal(await prisma.adminActionLog.count({where:{targetId:draft.id,action:"business.billing.reference_linked"}}),1);});
 await test("later failed or refunded payment state never promotes the historical draft",async()=>{for(const status of ["FAILED","REFUNDED"]){await prisma.payment.update({where:{id:linked.id},data:{status}});const row=(await billing.ownedBillingDrafts(owner.id,tenant.id))[0];assert.equal(row.linkedPaymentId,linked.id);assert.equal(row.status,"DRAFT_BLOCKED");assert.equal(row.totalPaise,null);assert.equal(row.issuedInvoice,false);assert.equal(row.collectionEnabled,false);await assert.rejects(()=>billing.linkBusinessBillingReference(admin.id,{draftId:draft.id,paymentId:linked.id}),rejectCode("INVALID_REFERENCE"));}await prisma.payment.update({where:{id:linked.id},data:{status:"PENDING"}});});
 const replacement=await payment();
 await test("linked reference cannot be replaced or cleared",async()=>{await assert.rejects(()=>billing.linkBusinessBillingReference(admin.id,{draftId:draft.id,paymentId:replacement.id}),rejectCode("REFERENCE_CONFLICT"));await assert.rejects(()=>prisma.businessBillingDraft.update({where:{id:draft.id},data:{linkedPaymentId:null}}));});
 await test("linked payment cannot be deleted independently",async()=>{await assert.rejects(()=>prisma.payment.delete({where:{id:linked.id}}),error=>String(error).includes("BusinessBillingDraft_payment_owner_fkey"));assert.equal((await prisma.businessBillingDraft.findUniqueOrThrow({where:{id:draft.id}})).linkedPaymentId,linked.id);});
 await test("revoked tenant retains private history but cannot mutate",async()=>{await ledger.revokeTenant(admin.id,tenant.id);assert.equal((await billing.ownedBillingDrafts(owner.id,tenant.id)).length,1);await assert.rejects(()=>billing.prepareBusinessBillingDraft(owner.id,input),rejectCode("INACTIVE_TENANT"));await assert.rejects(()=>billing.linkBusinessBillingReference(admin.id,{draftId:draft.id,paymentId:linked.id}),rejectCode("INACTIVE_TENANT"));});
 await test("unauthenticated API denied before registry access",async()=>{currentUser=null;assert.equal((await route.GET(new Request("http://localhost/api/business-workspace/billing?tenantId="+tenant.id))).status,401);assert.equal((await route.POST(req(input))).status,401);currentUser=owner;});
 await test("non-owner administrator cannot attach billing references",async()=>{currentAdmin=ordinaryAdmin;assert.equal((await adminRoute.PATCH(req({draftId:draft.id,paymentId:linked.id},"en","PATCH"))).status,403);currentAdmin=admin;});
 await test("actual middleware requires CSRF on both new mutation routes",async()=>{for(const [target,method] of [["/api/business-workspace/billing","POST"],["/api/admin/business-integrations/billing","PATCH"]]){assert.equal(middleware(new NextRequest("http://localhost"+target,{method})).status,403);assert.equal(middleware(new NextRequest("http://localhost"+target,{method,headers:{cookie:"naksharix_csrf=synthetic","x-csrf-token":"synthetic"}})).status,200);}});
 await test("tenant private GET and foreign tenant denial",async()=>{const response=await route.GET(new Request("http://localhost/api/business-workspace/billing?tenantId="+tenant.id));assert.equal(response.status,200);assert.equal(response.headers.get("cache-control"),"private, no-store");currentUser=other;assert.equal((await route.GET(new Request("http://localhost/api/business-workspace/billing?tenantId="+tenant.id))).status,404);currentUser=owner;});
 await test("disabled admission preserves only authenticated owner history",async()=>{
  for(const field of ["B2B_INTEGRATION_ENABLED","B2B_BILLING_DRAFTS_ENABLED"]){
   env[field]="false";
   const response=await route.GET(new Request("http://localhost/api/business-workspace/billing?tenantId="+tenant.id)),body=await response.json();assert.equal(response.status,200);assert.equal(response.headers.get("cache-control"),"private, no-store");assert.equal(body.data.enabled,false);assert.equal(body.data.drafts[0].id,draft.id);
   assert.equal((await route.POST(req(input))).status,503);assert.equal((await adminRoute.PATCH(req({draftId:draft.id,paymentId:linked.id},"en","PATCH"))).status,503);
   currentUser=other;assert.equal((await route.GET(new Request("http://localhost/api/business-workspace/billing?tenantId="+tenant.id))).status,404);currentUser=owner;env[field]="true";
  }
 });
 const routeTenant=await makeTenant(owner,admin,"route");
 await test("actual POST creates then replays the same draft with private caching",async()=>{const body={tenantId:routeTenant.id,period};const first=await route.POST(req(body)),second=await route.POST(req(body));assert.equal(first.status,201);assert.equal(second.status,200);assert.equal(first.headers.get("cache-control"),"private, no-store");assert.equal((await first.json()).data.draft.id,(await second.json()).data.draft.id);});
 await test("extra owner, price and issuance fields are rejected",async()=>{for(const field of ["ownerUserId","unitPricePaise","taxAmountPaise","status","paymentId"])assert.equal((await route.POST(req({...input,[field]:"override"}))).status,422);});
 await test("rate quota blocks before drafting",async()=>{rateLimited=true;assert.equal((await route.POST(req(input))).status,429);rateLimited=false;});
 await test("inactive and unsettled outcomes stay localized in all three languages",async()=>{const messages=[];for(const locale of ["en","hi","hinglish"]){const response=await route.POST(req(input,locale));assert.equal(response.status,409);const value=await response.json();assert.equal(value.details.billingCode,"INACTIVE_TENANT");messages.push(value.error);}assert.equal(new Set(messages).size,3);});
 // Both referenced month rows exist, so these checks cannot pass accidentally
 // because an unrelated foreign-key rejects a missing source month.
 await prisma.businessUsageMonth.createMany({data:["2020-01","2026-99"].map(value=>({tenantId:routeTenant.id,period:value,attemptedUnits:5,completedUnits:3,failedUnits:2,unitPricePaise:125}))});
 for(const [name,patch,constraint] of [
  ["issued status",{status:"ISSUED"},"status"],
  ["invented tax",{taxAmountPaise:0n},"status"],
  ["invented total",{totalPaise:375n},"status"],
  ["wrong subtotal",{subtotalPaise:376n},"amount"],
  ["malformed period",{period:"2026-99"},"period"]
 ])await test("SQL check rejects "+name,async()=>{
  const original=await prisma.businessBillingDraft.findUniqueOrThrow({where:{id:draft.id}});
  await assert.rejects(()=>prisma.businessBillingDraft.create({data:{...original,id:randomUUID(),reference:"B2B-DRAFT-2020-01-"+randomUUID().replaceAll("-","").repeat(2),tenantId:routeTenant.id,period:"2020-01",linkedPaymentId:null,...patch}}),error=>String(error).includes("BusinessBillingDraft_"+constraint+"_check"));
 });
 await test("no transport, invoice issuance or financial activation occurred",async()=>{assert.equal(externalRequests,0);assert.equal(await prisma.invoice.count({where:{userId:owner.id}}),0);assert.equal(await prisma.payment.count({where:{userId:{in:users},status:"PAID"}}),0);assert.equal(await prisma.businessBillingDraft.count({where:{status:{not:"DRAFT_BLOCKED"}}}),0);});
 await test("existing account cascade deletes its drafts and payments coherently",async()=>{await prisma.user.delete({where:{id:owner.id}});users.splice(users.indexOf(owner.id),1);assert.equal(await prisma.businessBillingDraft.count({where:{ownerUserId:owner.id}}),0);assert.equal(await prisma.payment.count({where:{userId:owner.id}}),0);assert.equal(await prisma.businessTenant.count({where:{ownerUserId:owner.id}}),0);});
 const report={result:"BILLING_RUNTIME_PASS",passed:passed.length,cases:passed,externalRequests,disposablePostgres:true,commercialApproval:false,taxApproval:false,collectionEnabled:false};
 if(process.env.BILLING_QA_OUTPUT)fs.writeFileSync(process.env.BILLING_QA_OUTPUT,JSON.stringify(report,null,2));
 console.log(JSON.stringify(report));
}finally{
 for(const id of users.reverse())await prisma.user.delete({where:{id}});
 await prisma.$disconnect();
}
