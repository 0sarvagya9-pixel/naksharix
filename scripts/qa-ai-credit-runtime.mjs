import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module,{createRequire} from "node:module";
import {randomUUID} from "node:crypto";
import {execFileSync} from "node:child_process";
const db=new URL(process.env.DATABASE_URL||"postgresql://invalid/invalid");
assert.equal(process.env.CI,"true");
assert.ok(["postgresql:","postgres:"].includes(db.protocol)&&["localhost","127.0.0.1"].includes(db.hostname)&&db.port==="5432"&&db.pathname==="/naksharix"&&db.username==="postgres","DISPOSABLE_DB_ONLY");
assert.notEqual(process.env.VERCEL_ENV,"production");
assert.equal(process.env.EMAIL_PROVIDER,"disabled");
process.env.NODE_ENV="test";
process.env.AI_ASTROLOGER_ENABLED="true";
process.env.GEMINI_API_KEY="synthetic-QA-no-network";
process.env.AI_CREDIT_USAGE_ENABLED="true";
process.env.AI_CREDIT_PACK_SALES_ENABLED="true";
process.env.AI_CREDIT_APPROVED_MODEL="gemini-2.5-flash";
process.env.GEMINI_MODEL="gemini-2.5-flash";
process.env.AI_CREDIT_PACK_VERSION="qa-v1";
process.env.AI_CREDIT_PACK_UNITS="4";
process.env.AI_CREDIT_PACK_PRICE_PAISE="10000";
process.env.RAZORPAY_KEY_ID="rzp_test_QAonly";
process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID=process.env.RAZORPAY_KEY_ID;
process.env.RAZORPAY_KEY_SECRET="synthetic-not-a-merchant-secret";
process.env.RAZORPAY_WEBHOOK_SECRET="synthetic-not-a-webhook-secret";
globalThis.fetch=async()=>{throw Error("EXTERNAL_NETWORK_FORBIDDEN");};
const require=createRequire(import.meta.url),ts=require("typescript");
const originalResolve=Module._resolveFilename,originalLoad=Module._load;
Module._resolveFilename=function(name,...args){return originalResolve.call(this,name.startsWith("@/")?path.resolve(name.slice(2)):name,...args);};
Module._load=function(name,...args){if(name==="server-only")return {};if(name==="razorpay")return class {constructor(){}};return originalLoad.call(this,name,...args);};
require.extensions[".ts"]=function(module,file){module._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);};
const {prisma}=require("@/lib/db"),ledger=require("@/lib/ai/credit-ledger"),{AI_CREDIT_TERMS_VERSION}=require("@/lib/ai/credit-contract");
const {recordSignedRefundReceipt}=require("@/lib/payments/refund-evidence");
const ids=[],receiptIds=[],run=randomUUID().replaceAll("-","");
try{
 assert.equal(await ledger.creditSchemaReady(),true);
 assert.deepEqual(await ledger.availableCreditOffer(),{version:"qa-v1",units:4,pricePaise:10000});
 async function user(suffix,role="USER",verified=true){const u=await prisma.user.create({data:{name:"Synthetic QA "+suffix,email:"credit-"+run+"-"+suffix+"@example.invalid",role,emailVerified:verified?new Date():null}});ids.push(u.id);return u;}
 const u=await user("customer"),other=await user("other"),admin=await user("admin","ADMIN"),unverified=await user("unverified","USER",false);
 assert.equal((await ledger.reserveAiCredit(admin.id,randomUUID())).kind,"account");
 assert.equal((await ledger.reserveAiCredit(unverified.id,randomUUID())).kind,"account");
 assert.equal((await ledger.reserveAiCredit(other.id,randomUUID())).kind,"empty");
 async function grant(suffix,purpose="AI_CREDITS",window={},units=4){
 const intent=randomUUID(),p=await prisma.payment.create({data:{userId:u.id,provider:"RAZORPAY",purpose,status:"PAID",amount:100,currency:"INR",providerPaymentId:"pay_QA"+run+suffix,metadata:{aiCreditIntent:intent,aiCreditPack:{intent,version:"qa-v1",units,pricePaise:10000,termsVersion:AI_CREDIT_TERMS_VERSION},gatewayStatus:"captured"}}});
 await prisma.aiCreditGrant.create({data:{paymentId:p.id,units,remaining:units,offerVersion:"qa-v1",...window}});return p;
 }
 const pack=await grant("pack");
 assert.equal((await ledger.creditAccountSummary(u.id)).remaining,4);
 const requestId=randomUUID(),claims=await Promise.all([ledger.reserveAiCredit(u.id,requestId),ledger.reserveAiCredit(u.id,randomUUID()),ledger.reserveAiCredit(u.id,randomUUID())]);
 assert.equal(claims.filter(x=>x.kind==="reserved").length,1);assert.equal(claims.filter(x=>x.kind==="busy").length,2);
 const first=claims.find(x=>x.kind==="reserved");assert.equal(await ledger.finishAiCredit(other.id,first.id,true),false);
 assert.equal(await ledger.finishAiCredit(u.id,first.id,false),false);
 assert.equal((await ledger.creditAccountSummary(u.id)).remaining,4);
 const secondId=randomUUID(),second=await ledger.reserveAiCredit(u.id,secondId);assert.equal(second.kind,"reserved");
 assert.equal(await ledger.finishAiCredit(u.id,second.id,true),true);assert.equal(await ledger.finishAiCredit(u.id,second.id,true),false);
 assert.equal((await ledger.reserveAiCredit(u.id,secondId)).kind,"duplicate");
 assert.equal((await ledger.creditAccountSummary(u.id)).remaining,3);
 const exp=await ledger.reserveAiCredit(u.id,randomUUID());assert.equal(exp.kind,"reserved");
 await prisma.aiCreditUse.update({where:{id:exp.id},data:{expiresAt:new Date(Date.now()-1000)}});
 assert.equal((await ledger.creditAccountSummary(u.id)).remaining,3,"reclaimable expired reservation");
 const third=await ledger.reserveAiCredit(u.id,randomUUID());assert.equal(third.kind,"reserved");
 assert.equal((await prisma.aiCreditUse.findUniqueOrThrow({where:{id:exp.id}})).status,"RELEASED");
 const refund="rfnd_QA"+run;receiptIds.push("razorpay-refund:"+refund);
 assert.equal(await recordSignedRefundReceipt({id:refund,payment_id:pack.providerPaymentId,amount:100,status:"processed"}),100);
 assert.equal(await ledger.finishAiCredit(u.id,third.id,true),false,"no response entitlement after signed refund");
 assert.equal((await ledger.creditAccountSummary(u.id)).remaining,0);
 assert.equal((await ledger.reserveAiCredit(u.id,randomUUID())).kind,"empty");
 const now=Date.now();
 await grant("expired","AI_MEMBERSHIP",{validFrom:new Date(now-7200000),validUntil:new Date(now-3600000)},2);
 await grant("future","AI_MEMBERSHIP",{validFrom:new Date(now+3600000),validUntil:new Date(now+7200000)},2);
 const active=await grant("active","AI_MEMBERSHIP",{validFrom:new Date(now-3600000),validUntil:new Date(now+3600000)},2);
 assert.equal((await ledger.creditAccountSummary(u.id)).remaining,2);
 const m=await ledger.reserveAiCredit(u.id,randomUUID());assert.equal(m.kind,"reserved");
 assert.equal((await prisma.aiCreditUse.findUniqueOrThrow({where:{id:m.id}})).grantPaymentId,active.id);
 await prisma.aiCreditGrant.update({where:{paymentId:active.id},data:{validUntil:new Date(Date.now()-1000)}});
 assert.equal(await ledger.finishAiCredit(u.id,m.id,true),false);
 assert.equal((await ledger.creditAccountSummary(u.id)).remaining,0);
 console.log("AI_CREDIT_RUNTIME_PASS "+JSON.stringify({atomicConcurrentReservations:true,duplicateDenied:true,wrongOwnerDenied:true,providerFailureRelease:true,expiredReservationRecovery:true,signedRefundGuard:true,expiredAndFutureMembershipGrantsDenied:true,midflightMembershipExpiryDenied:true,scope:"disposable PostgreSQL; synthetic credit and membership grants; no AI or merchant network"}));
}finally{
 await prisma.auditLog.deleteMany({where:{id:{in:receiptIds}}});
 for(const id of ids.reverse())await prisma.user.delete({where:{id}});
 await prisma.$disconnect();
}

// A distinct process exercises the real membership ledger and isolated provider adapter.
execFileSync(process.execPath,[path.resolve("scripts/qa-ai-membership-runtime.mjs")],{cwd:process.cwd(),stdio:"inherit",timeout:180000});
