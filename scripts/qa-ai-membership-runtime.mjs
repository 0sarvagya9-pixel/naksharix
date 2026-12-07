// Runtime membership lifecycle. Actual application ledger, actual Prisma
// storage and actual merchant adapter; every HTTP response is synthetic.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module,{createRequire} from "node:module";
import {randomUUID} from "node:crypto";
const db=new URL(process.env.DATABASE_URL||"postgresql://invalid/invalid");
assert.equal(process.env.CI,"true");
assert.ok(["postgresql:","postgres:"].includes(db.protocol)&&["localhost","127.0.0.1"].includes(db.hostname)&&db.port==="5432"&&db.pathname==="/naksharix"&&db.username==="postgres","DISPOSABLE_DB_ONLY");
assert.notEqual(process.env.VERCEL_ENV,"production");
assert.equal(process.env.EMAIL_PROVIDER,"disabled");
Object.assign(process.env,{
 NODE_ENV:"test",AI_ASTROLOGER_ENABLED:"true",GEMINI_API_KEY:"synthetic-QA-no-network",
 AI_CREDIT_USAGE_ENABLED:"true",AI_CREDIT_APPROVED_MODEL:"gemini-2.5-flash",GEMINI_MODEL:"gemini-2.5-flash",
 AI_MEMBERSHIP_SALES_ENABLED:"true",AI_MEMBERSHIP_PLAN_ID:"plan_QAonly",AI_MEMBERSHIP_VERSION:"qa-v1",
 AI_MEMBERSHIP_PRICE_PAISE:"10000",AI_MEMBERSHIP_UNITS:"4",AI_MEMBERSHIP_TOTAL_CYCLES:"3",
 RAZORPAY_KEY_ID:"rzp_test_QAonly",NEXT_PUBLIC_RAZORPAY_KEY_ID:"rzp_test_QAonly",
 RAZORPAY_KEY_SECRET:"synthetic-not-a-merchant-secret",RAZORPAY_WEBHOOK_SECRET:"synthetic-not-a-webhook-secret"
});
const require=createRequire(import.meta.url),ts=require("typescript"),resolve=Module._resolveFilename,load=Module._load;
Module._resolveFilename=function(name,...args){return resolve.call(this,name.startsWith("@/")?path.resolve(name.slice(2)):name,...args);};
Module._load=function(name,...args){if(name==="server-only")return {};if(name==="razorpay")return class {constructor(){}};return load.call(this,name,...args);};
require.extensions[".ts"]=(m,file)=>m._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);
const run=randomUUID().replaceAll("-",""),subscriptions=new Map(),payments=new Map();
let creates=0,cancels=0,uncertainCancel=false;
globalThis.fetch=async (input,options={})=>{
 const url=new URL(String(input));assert.equal(url.origin,"https://api.razorpay.com");assert.equal(url.search,"");assert.equal(options.redirect,"error");
 const method=options.method||"GET",p=url.pathname,reply=v=>Response.json(v);
 if(p==="/v1/plans/plan_QAonly"&&method==="GET")return reply({id:"plan_QAonly",period:"monthly",interval:1,item:{amount:10000,currency:"INR"}});
 if(p==="/v1/subscriptions"&&method==="POST"){
  const b=JSON.parse(options.body);assert.equal(b.plan_id,"plan_QAonly");assert.equal(b.total_count,3);assert.equal(b.quantity,1);
  const id="sub_QA"+run+(++creates);const s={...b,id,status:"created",short_url:"https://rzp.io/i/syntheticQA",paid_count:0};
  subscriptions.set(id,s);return reply(s);
 }
 const sm=p.match(/^\/v1\/subscriptions\/(sub_[A-Za-z0-9]+)(\/cancel)?$/);
 if(sm){
  const s=subscriptions.get(sm[1]);assert.ok(s,"unknown synthetic subscription");
  if(!sm[2]&&method==="GET")return reply(s);
  if(sm[2]&&method==="POST"){
   assert.deepEqual(JSON.parse(options.body),{cancel_at_cycle_end:false});cancels++;
   if(uncertainCancel)throw Error("SYNTHETIC_UNKNOWN_CANCEL_OUTCOME");
   await new Promise(r=>setTimeout(r,35));s.status="cancelled";return reply(s);
  }
 }
 const pm=p.match(/^\/v1\/payments\/(pay_[A-Za-z0-9]+)$/);
 if(pm&&method==="GET"){const row=payments.get(pm[1]);assert.ok(row);return reply(row);}
 throw Error("EXTERNAL_NETWORK_OR_UNEXPECTED_REQUEST_FORBIDDEN: "+method+" "+p);
};
const {prisma}=require("@/lib/db"),ledger=require("@/lib/ai/membership-ledger"),credit=require("@/lib/ai/credit-ledger");
const {recordSignedRefundReceipt}=require("@/lib/payments/refund-evidence");
const ids=[],receipts=[];
async function user(label,role="USER",verified=true){
 const u=await prisma.user.create({data:{name:"Synthetic membership QA",email:"membership-"+run+"-"+label+"@example.invalid",role,emailVerified:verified?new Date():null}});
 ids.push(u.id);return u;
}
async function start(u,offer,intent=randomUUID()){
 const row=await ledger.startMembership(u.id,intent,offer);assert.ok(row);
 const stored=await prisma.aiMembership.findUniqueOrThrow({where:{id:row.id}});
 return {row,stored,s:subscriptions.get(stored.providerSubscriptionId),intent};
}
const now=Math.floor(Date.now()/1000),day=86400;
function payment(label){
 const suffix=run+label;const p={id:"pay_QA"+suffix,order_id:"order_QA"+suffix,invoice_id:"inv_QA"+suffix,status:"captured",amount:10000,currency:"INR",amount_refunded:0};
 payments.set(p.id,{...p});return p;
}
function cycle(s,count,start,end){return {...s,status:"active",paid_count:count,current_start:start,current_end:end};}
async function refund(p,amount){
 const id="rfnd_QA"+randomUUID().replaceAll("-","");
 receipts.push("razorpay-refund:"+id);
 return recordSignedRefundReceipt({id,payment_id:p.id,status:"processed",amount});
}
const countCycles=id=>prisma.aiMembershipCycle.count({where:{membershipId:id}});
try{
 assert.equal(await ledger.membershipSchemaReady(),true);
 const offer=await ledger.availableMembershipOffer();assert.deepEqual(offer,{version:"qa-v1",planId:"plan_QAonly",pricePaise:10000,unitsPerCycle:4,totalCycles:3,approvedModel:"gemini-2.5-flash"});
 const u=await user("owner"),other=await user("other"),admin=await user("admin","ADMIN"),unverified=await user("unverified","USER",false);
 assert.equal(await ledger.startMembership(admin.id,randomUUID(),offer),null);
 assert.equal(await ledger.startMembership(unverified.id,randomUUID(),offer),null);
 assert.equal(await ledger.startMembership(u.id,randomUUID(),{...offer,pricePaise:10001}),null);
 const intent=randomUUID(),parallel=await Promise.all([ledger.startMembership(u.id,intent,offer),ledger.startMembership(u.id,intent,offer)]);
 assert.equal(creates,1,"concurrent identical intent sends one merchant creation");
 assert.equal(parallel[0].id,parallel[1].id);
 const stored=await prisma.aiMembership.findUniqueOrThrow({where:{id:parallel[0].id}}),s=subscriptions.get(stored.providerSubscriptionId);
 assert.equal(stored.state,"AWAITING_AUTHORIZATION");
 assert.equal((await ledger.startMembership(u.id,intent,offer)).authorizationUrl,"https://rzp.io/i/syntheticQA");
 assert.equal(await ledger.startMembership(u.id,randomUUID(),offer),null);
 assert.equal(await ledger.refreshMembership(other.id,stored.id),null);
 assert.equal(await ledger.requestMembershipCancellation(other.id,stored.id),null);
 assert.equal((await ledger.listMemberships(other.id)).length,0);
 s.status="authenticated";
 assert.equal(await ledger.processMembershipEvent("subscription.authenticated",{...s},null),true);
 assert.equal(await countCycles(stored.id),0);
 assert.equal((await credit.creditAccountSummary(u.id)).remaining,0);
 assert.equal((await ledger.listMemberships(u.id))[0].authorizationUrl,null);
 s.status="active";
 const first=payment("expired"),firstCycle=cycle(s,1,now-32*day,now-2*day);
 payments.get(first.id).amount=9999;
 await assert.rejects(ledger.processMembershipEvent("subscription.charged",firstCycle,first),/MEMBERSHIP_CHARGE_PROVIDER_MISMATCH/);
 assert.equal(await countCycles(stored.id),0);
 payments.get(first.id).amount=10000;
 await Promise.all([ledger.processMembershipEvent("subscription.charged",firstCycle,first),ledger.processMembershipEvent("subscription.charged",firstCycle,first)]);
 assert.equal(await countCycles(stored.id),1);
 assert.equal((await credit.creditAccountSummary(u.id)).remaining,0,"expired cycle never rolls over");
 const second=payment("renewed"),secondCycle=cycle(s,2,now-2*day,now+28*day);
 await ledger.processMembershipEvent("subscription.charged",secondCycle,second);
 assert.equal(await countCycles(stored.id),2);assert.equal((await credit.creditAccountSummary(u.id)).remaining,4);
 assert.equal((await ledger.listMemberships(u.id))[0].cycles.find(c=>c.cycleNumber===2).availableUnits,4);
 const linked=await prisma.aiMembershipCycle.findUniqueOrThrow({where:{providerInvoiceId:second.invoice_id}});
 await prisma.aiCreditGrant.update({where:{paymentId:linked.paymentId},data:{validUntil:new Date(Date.now()-1000)}});
 assert.equal((await ledger.listMemberships(u.id))[0].cycles.find(c=>c.cycleNumber===2).availableUnits,0,"inconsistent or expired grant cannot be displayed as usable");
 assert.equal((await credit.creditAccountSummary(u.id)).remaining,0);
 await prisma.aiCreditGrant.update({where:{paymentId:linked.paymentId},data:{validUntil:linked.periodEnd}});
 const claim=await credit.reserveAiCredit(u.id,randomUUID());assert.equal(claim.kind,"reserved");
 assert.equal(await credit.finishAiCredit(u.id,claim.id,true),true);
 assert.equal((await credit.creditAccountSummary(u.id)).remaining,3);
 const conflict=payment("conflict");await assert.rejects(ledger.processMembershipEvent("subscription.charged",secondCycle,conflict),/MEMBERSHIP_DUPLICATE_CYCLE_CONFLICT/);
 const overlap=payment("overlap");await assert.rejects(ledger.processMembershipEvent("subscription.charged",cycle(s,3,now-day,now+29*day),overlap),/MEMBERSHIP_PERIOD_OVERLAP/);
 assert.equal(await countCycles(stored.id),2);
 await Promise.all([ledger.requestMembershipCancellation(u.id,stored.id),ledger.requestMembershipCancellation(u.id,stored.id)]);
 assert.equal(cancels,1,"concurrent cancellation sends one provider mutation");
 assert.equal((await ledger.refreshMembership(u.id,stored.id)).state,"CANCELED");
 s.status="active";assert.equal((await ledger.refreshMembership(u.id,stored.id)).state,"CANCELED","terminal status is monotonic");
 assert.equal((await credit.creditAccountSummary(u.id)).remaining,3,"confirmed cancellation retains paid credits to expiry");
 assert.equal((await ledger.requestMembershipCancellation(u.id,stored.id)).state,"CANCELED");assert.equal(cancels,1);
 const otherMembership=await start(other,offer);assert.ok(otherMembership.s);
 otherMembership.s.status="active";
 const early=payment("earlyRefund"),earlyCycle=cycle(otherMembership.s,1,now-day,now+29*day);
 assert.equal(await refund(early,1000),1000);
 await ledger.processMembershipEvent("subscription.charged",earlyCycle,early);
 let record=await prisma.payment.findUniqueOrThrow({where:{providerPaymentId:early.id},include:{aiCreditGrant:true}});
 assert.equal(record.status,"PAID");assert.ok(record.aiCreditGrant.suspendedAt);assert.equal((await credit.creditAccountSummary(other.id)).remaining,0);
 assert.equal(await refund(early,9000),10000);
 await ledger.processMembershipEvent("subscription.charged",earlyCycle,early);
 record=await prisma.payment.findUniqueOrThrow({where:{providerPaymentId:early.id},include:{aiCreditGrant:true}});
 assert.equal(record.status,"REFUNDED");assert.ok(record.aiCreditGrant.revokedAt);
 assert.equal(await countCycles(otherMembership.row.id),1);
 uncertainCancel=true;
 const uncertain=await ledger.requestMembershipCancellation(other.id,otherMembership.row.id);assert.equal(uncertain.state,"CANCEL_PENDING");assert.equal(cancels,2);
 assert.equal((await ledger.requestMembershipCancellation(other.id,otherMembership.row.id)).state,"CANCEL_PENDING");assert.equal(cancels,2,"unknown cancel result is not blindly resent");
 assert.equal(await ledger.startMembership(other.id,randomUUID(),offer),null,"unresolved mandate blocks a new subscription");
 console.log("AI_MEMBERSHIP_RUNTIME_PASS "+JSON.stringify({concurrentCreate:true,authorizationWithoutGrant:true,renewal:true,expiredNoRollover:true,chargeReplay:true,overlapDenied:true,foreignOwnerDenied:true,concurrentCancellation:true,unknownCancellationHeld:true,earlyPartialAndFullRefund:true,actualLedger:true,realMerchantCalls:0}));
}finally{
 await prisma.auditLog.deleteMany({where:{id:{in:receipts}}});
 await prisma.aiMembership.deleteMany({where:{userId:{in:ids}}});
 for(const id of ids.reverse())await prisma.user.delete({where:{id}});
 await prisma.$disconnect();
}
