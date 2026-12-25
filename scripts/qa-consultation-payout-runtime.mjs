import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module,{createRequire} from "node:module";
import {randomUUID} from "node:crypto";
const db=new URL(process.env.DATABASE_URL||"postgresql://invalid/invalid");
assert.equal(process.env.CI,"true");
assert.ok(["postgresql:","postgres:"].includes(db.protocol)&&["localhost","127.0.0.1"].includes(db.hostname)&&db.port==="5432"&&db.pathname==="/naksharix"&&db.username==="postgres","DISPOSABLE_DB_ONLY");
assert.notEqual(process.env.VERCEL_ENV,"production");assert.equal(process.env.EMAIL_PROVIDER,"disabled");
process.env.NODE_ENV="test";globalThis.fetch=async()=>{throw Error("EXTERNAL_NETWORK_FORBIDDEN");};
const require=createRequire(import.meta.url),ts=require("typescript");let identity=null;
const oldResolve=Module._resolveFilename,oldLoad=Module._load;
Module._resolveFilename=function(name,...args){return oldResolve.call(this,name.startsWith("@/")?path.resolve(name.slice(2)):name,...args)};
Module._load=function(name,...args){if(name==="server-only")return {};if(name==="@/lib/auth/jwt")return {getCurrentUser:async()=>identity};return oldLoad.call(this,name,...args)};
require.extensions[".ts"]=function(module,file){module._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file)};
const {prisma}=require("@/lib/db"),ledger=require("@/lib/consultations/payout-ledger"),professional=require("@/app/api/astrologer/payouts/route"),admin=require("@/app/api/admin/payouts/route"),{recordSignedRefundReceipt}=require("@/lib/payments/refund-evidence");
const ids=[],refundIds=[],run=randomUUID().replaceAll("-","");let checks=0,n=0;
function check(v,m){assert.ok(v,m);checks++;}
async function account(label,role="USER"){const u=await prisma.user.create({data:{name:"Synthetic payout QA",email:run+"-"+label+"@example.invalid",role,emailVerified:new Date()}});ids.push(u.id);return {...u,isAdminLogin:false};}
async function profile(user,status="APPROVED"){return prisma.astrologerProfile.create({data:{userId:user.id,displayName:"Synthetic practitioner",status,approvedAt:status==="APPROVED"?new Date():null}});}
async function booking(owner,p,mode,options={}){
 const {amount=100,status="COMPLETED",paymentStatus="PAID",future=false}=options;
 return prisma.consultationBooking.create({data:{userId:owner.id,astrologerProfileId:p.id,mode,amount,status,paymentStatus,scheduledAt:new Date(Date.now()+(future?86400000:-86400000)),durationMins:30,question:"Synthetic isolated QA"}});
}
async function capture(b,overrides={}){
 const tag=run+String(++n);
 return prisma.payment.create({data:{userId:b.userId,provider:"RAZORPAY",purpose:"CONSULTATION",status:"PAID",currency:"INR",amount:b.amount,providerOrderId:"order_QA"+tag,providerPaymentId:"pay_QA"+tag,metadata:{bookingId:b.id,gatewayStatus:"captured"},...overrides}});
}
async function refund(p){const id="rfnd_QA"+randomUUID().replaceAll("-","");refundIds.push("razorpay-refund:"+id);check(await recordSignedRefundReceipt({id,payment_id:p.providerPaymentId,amount:100,status:"processed"})===100,"signed partial refund fixture");}
function req(body,method="POST"){return new Request("http://localhost:3000/isolated",{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});}
async function expect(response,status){assert.equal(response.status,status,await response.clone().text());checks++;return (await response.json()).data;}
const post=x=>professional.POST(req(x)),patch=x=>admin.PATCH(req(x,"PATCH"));
const input=amountPaise=>({amountPaise,requestId:randomUUID()});
const review=(p,action,extra={})=>({id:p.id,expectedUpdatedAt:p.updatedAt,action,note:"Synthetic factual review for isolated QA only.",operatorConfirmed:action!=="APPROVE",...extra});
try{
 const owner=await account("customer"),other=await account("other"),provider=await account("provider","ASTROLOGER"),stranger=await account("stranger","ASTROLOGER"),pending=await account("pending","ASTROLOGER"),operator=await account("admin","SUPER_ADMIN");
 const p=await profile(provider),sp=await profile(stranger),pp=await profile(pending,"PENDING_REVIEW");
 const paid=[];
 for(const mode of ["CHAT","AUDIO","VIDEO"]){const b=await booking(owner,p,mode);paid.push(await capture(b));}
 // Editable paid status alone, incorrect owner/amount, duplicates, future
 // completion, unpaid/free, refunded capture and uncompleted service excluded.
 await booking(owner,p,"CHAT");
 await capture(await booking(owner,p,"AUDIO"),{userId:other.id});
 await capture(await booking(owner,p,"VIDEO"),{amount:90});
 const duplicate=await booking(owner,p,"CHAT");await capture(duplicate);await capture(duplicate);
 await capture(await booking(owner,p,"AUDIO",{future:true}));
 await capture(await booking(owner,p,"VIDEO",{status:"CONFIRMED"}));
 await capture(await booking(owner,p,"CHAT",{paymentStatus:"FREE"}));
 await refund(await capture(await booking(owner,p,"AUDIO")));
 identity=null;await expect(await professional.GET(),403);await expect(await post(input(100)),403);
 identity=owner;await expect(await post(input(100)),403);
 identity=pending;await expect(await post(input(100)),403);
 identity=provider;
 const baseline=await expect(await professional.GET(),200);
 check(baseline.eligibleBookings===3&&baseline.availableCeilingPaise===30000,"exact three-mode gross balance");
 check(baseline.paidPaise===0&&baseline.reservedPaise===0&&baseline.canRequest,"ready");
 await expect(await post(input(30001)),409);await expect(await post({...input(1),userId:other.id}),422);
 const intent=input(10000),made=await expect(await post(intent),201);
 check(made.transferInitiated===false&&made.payout.status==="PENDING","request only");
 const replay=await expect(await post(intent),200);
 check(replay.duplicate&&replay.payout.id===made.payout.id,"exact retry");
 await expect(await post({...intent,amountPaise:10001}),409);
 const b=await expect(await professional.GET(),200);check(b.reservedPaise===10000&&b.availableCeilingPaise===20000,"reservation counted");
 identity=stranger;check((await expect(await professional.GET(),200)).payouts.length===0,"owner isolation");await expect(await post(input(1)),409);
 await expect(await patch(review(made.payout,"APPROVE")),403);
 identity=operator;
 await expect(await patch(review(made.payout,"RECORD_COMPLETED",{reference:"QA-"+run})),422);
 const approved=(await expect(await patch(review(made.payout,"APPROVE")),200)).payout;
 check(approved.status==="APPROVED","approval is not payment");
 await expect(await patch(review(made.payout,"REJECT")),409);
 await expect(await patch(review(approved,"RECORD_COMPLETED",{operatorConfirmed:false,reference:"QA-"+run})),422);
 await expect(await patch(review(approved,"RECORD_COMPLETED")),422);
 const done=await expect(await patch(review(approved,"RECORD_COMPLETED",{reference:"QA-"+run})),200);
 check(done.payout.status==="COMPLETED"&&done.transferInitiated===false,"record only");
 check(await prisma.adminActionLog.count({where:{targetType:"Payout",targetId:done.payout.id}})===2,"review audit");
 identity=provider;
 const race=await Promise.all([post(input(15000)),post(input(15000))]);
 check(race.map(r=>r.status).sort().join(",")==="201,409","no double reservation");
 const second=(await expect(race.find(r=>r.status===201),201)).payout;
 identity=operator;
 const secondApproved=(await expect(await patch(review(second,"APPROVE")),200)).payout;
 await expect(await patch(review(secondApproved,"RECORD_COMPLETED",{reference:"QA-"+run})),409);
 await refund(paid[0]); // balance now below paid + reserved; do not approve/settle
 await expect(await patch(review(secondApproved,"RECORD_COMPLETED",{reference:"QA-NEW-"+run})),409);
 const rejected=await expect(await patch(review(secondApproved,"REJECT")),200);check(rejected.payout.status==="REJECTED","release rejected reservation");
 identity=provider;
 const final=await expect(await professional.GET(),200);
 check(final.eligibleGrossPaise===20000&&final.paidPaise===10000&&final.reservedPaise===0&&final.availableCeilingPaise===10000,"partial refund and reservation reconciliation");
 check(await prisma.payout.count({where:{userId:provider.id}})===2,"no extra payout rows");
 check(await prisma.payout.count({where:{userId:{in:[stranger.id,pending.id]}}})===0,"no cross owner request");
 check(ledger.payoutPaise("12.34")===1234,"exact cents");
 for(const x of ["1.001","-1","1e6","10000000000","NaN"]){assert.throws(()=>ledger.payoutPaise(x));checks++;}
 console.log("CONSULTATION_PAYOUT_RUNTIME_PASS "+JSON.stringify({checks,modes:3,roleIsolation:true,captureAndRefund:true,concurrency:true,manualReview:true,externalTransfers:0,providerCalls:0,scope:"actual handlers and disposable PostgreSQL; only synthetic manual review records"}));
}finally{
 await prisma.auditLog.deleteMany({where:{id:{in:refundIds}}});
 for(const id of ids.reverse())await prisma.user.delete({where:{id}});
 await prisma.$disconnect();
}
