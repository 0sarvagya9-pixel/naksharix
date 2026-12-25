import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { createRequire } from "node:module";
const { NextRequest } = createRequire(import.meta.url)("next/server");
import { sourceLoader } from "./qa-browser-module-loader.mjs";

// This suite exercises the actual HTTP handlers with real isolated PostgreSQL
// persistence. Session identity, OTP/email transports and quotas are injected
// test boundaries. No real user, external provider, payment, or production data.
const allowed="postgresql://postgres:postgres@127.0.0.1:5432/naksharix_s201?schema=public";
assert.equal(process.env.DATABASE_URL,allowed,"Refuse every non-disposable database");
assert.equal(process.env.S201_DISPOSABLE_DB,"1","Explicit isolated test guard required");
const prisma=new PrismaClient();
let actor=null, mailCalls=0, otpPreparations=0, otpRecords=0;
const log={error(){},warn(){},info(){}};
const load=sourceLoader({
 "server-only":{},
 "@/lib/db":{prisma},
 "@/lib/auth/jwt":{getCurrentUser:async()=>actor},
 "@/lib/monitoring/logger":{logger:log},
 "@/lib/rate-limit":{rateLimit:async()=>({allowed:true})},
 "@/lib/auth/public-quota":{claimPublicAuthQuota:async()=>true,trustedPublicClientIp:()=> "127.0.0.1"},
 "@/lib/analytics/onboarding":{beginOnboardingMeasurement:async()=>null},
 "@/lib/auth/otp-service":{
   normalizeAuthEmail:s=>s.trim().toLowerCase(),
   prepareEmailVerificationOtp:()=>{otpPreparations++;return {code:"000000",codeHash:"synthetic-no-secret",expiresAt:new Date(Date.now()+300000)}},
   replaceEmailVerificationOtpRecord:async()=>{otpRecords++},
   deliverEmailVerificationOtp:async()=>({sent:false})
 },
 "@/lib/consultations/booking-email":{sendConsultationBookingEmail:async()=>{mailCalls++;return {sent:false}}},
});
const paths={
 signup:"app/api/auth/signup/route.ts",
 profile:"app/api/astrologer/profile/route.ts",
 evidence:"app/api/astrologer/credentials/route.ts",
 review:"app/api/admin/astrologers/review/route.ts",
 documentReview:"app/api/admin/astrologers/credentials/route.ts",
 availability:"app/api/astrologer/availability/route.ts",
 booking:"app/api/consultation-bookings/route.ts",
 pandit:"app/api/admin/puja-partners/route.ts",
 publicPandits:"app/api/puja/partners/route.ts",
};
const routes=Object.fromEntries(Object.entries(paths).map(([key,file])=>[key,load(file)]));
const revision=load("lib/astrologers/review-revision.ts");
const contracts=load("lib/admin/editorial-client.ts");
const results=[];
const req=(body,method="POST")=>new NextRequest("http://127.0.0.1:3000/api/synthetic",{method,headers:{"Content-Type":"application/json",origin:"http://127.0.0.1:3000"},body:JSON.stringify(body)});
async function invoke(route,body,status,method="POST"){
 const response=await routes[route][method](req(body,method));
 const data=await response.json();
 assert.equal(response.status,status,route+" "+method+": "+JSON.stringify(data).slice(0,500));
 assert.equal(response.headers.get("cache-control"),"no-store");
 return data.data;
}
async function check(name,fn){await fn();results.push(name);console.log("PASS "+name);}
const pInput={displayName:"Synthetic provider",photoUrl:"",bio:"Synthetic professional biography for isolated QA.",introLine:"",experienceYears:3,specialization:"Vedic astrology",languages:"Hindi, English",consultationPrice:10,pricePerSession:300,skills:"Vedic astrology",city:"",country:"",availabilityStatus:"ONLINE",availableForChat:true,availableForCall:false,availableForVideo:false};
const credential={credentialName:"Synthetic qualification",issuer:"Synthetic issuer",issuedYear:2025,referenceUrl:"https://issuer.example.invalid/reference"};
let provider,profile,admin,customer,slot,partner;
const row=()=>prisma.astrologerProfile.findUniqueOrThrow({where:{id:profile.id}});
const audits=()=>prisma.adminActionLog.count({where:{targetType:"AstrologerProfile",targetId:profile.id}});
const approval=(current,action="APPROVE")=>({profileId:profile.id,expectedUpdatedAt:current.updatedAt.toISOString(),action});
const doc=(current,decision="DOCUMENTS_REVIEWED")=>({profileId:profile.id,expectedUpdatedAt:current.updatedAt.toISOString(),decision,note:"Synthetic independent document handling test"});
const actorFor=u=>({...u,effectiveRole:u.role,isAdminLogin:false,canBypassPayment:false});
async function publicPandits(){const r=await routes.publicPandits.GET();assert.equal(r.status,200);return (await r.json()).data.partners;}
const date=new Date(Date.now()+8*86400000).toISOString().slice(0,10);
const day=new Date(date+"T00:00:00Z").getUTCDay();
try {
 await check("disposable schema starts with zero providers",async()=>{assert.equal(await prisma.astrologerProfile.count(),0);assert.equal(await prisma.pujaPartner.count(),0);assert.equal((await publicPandits()).length,0)});
 await check("actual signup creates pending professional account",async()=>{
  const a=await invoke("signup",{name:"Synthetic provider",email:"provider@example.invalid",password:"Synthetic-Pass-012345",role:"ASTROLOGER",locale:"en"},201);
  assert.equal(a.verificationRequired,true);assert.equal(a.deliverySent,false);
  provider=await prisma.user.findUniqueOrThrow({where:{email:"provider@example.invalid"}});
  profile=await prisma.astrologerProfile.findUniqueOrThrow({where:{userId:provider.id}});
  assert.equal(provider.role,"ASTROLOGER");assert.equal(provider.emailVerified,null);assert.equal(profile.status,"PENDING_REVIEW");
  assert.equal(otpPreparations,1);assert.equal(otpRecords,1);
 });
 await check("public signup cannot create admin",async()=>{
  await invoke("signup",{name:"Synthetic attacker",email:"attacker@example.invalid",password:"Synthetic-Pass-012345",role:"ADMIN",locale:"en"},422);
  assert.equal(await prisma.user.count({where:{email:"attacker@example.invalid"}}),0);
 });
 admin=await prisma.user.create({data:{name:"Synthetic reviewer",email:"reviewer@example.invalid",role:"ADMIN"}});
 customer=await prisma.user.create({data:{name:"Synthetic customer",email:"customer@example.invalid",role:"USER",emailVerified:new Date()}});
 actor=actorFor(admin);
 await check("unverified professional approval rejected",async()=>{const before=await row();await invoke("review",approval(before),422);assert.equal((await row()).status,"PENDING_REVIEW");assert.equal(await audits(),0)});
 await check("synthetic verified identity boundary and profile submission",async()=>{
  provider=await prisma.user.update({where:{id:provider.id},data:{emailVerified:new Date(),emailVerifiedAt:new Date()}});
  actor=actorFor(provider);
  await invoke("profile",pInput,200);
  assert.equal((await row()).status,"PENDING_REVIEW");
 });
 await check("provider cannot self-approve",async()=>{await invoke("review",approval(await row()),403);assert.equal(await audits(),0)});
 await check("credential reference submission is pending, not verification",async()=>{
  await invoke("evidence",credential,200);const v=await row();assert.equal(v.certificates.reviewStatus,"PENDING");assert.equal(v.certificates.reviewedBy,null);
  await invoke("evidence",{...credential,referenceUrl:"http://issuer.example.invalid"},422);
  assert.equal((await row()).certificates.evidence.referenceUrl,credential.referenceUrl);
 });
 actor=actorFor(admin);
 await check("admin review requires current revision",async()=>{await invoke("review",{profileId:profile.id,action:"APPROVE"},422);await invoke("documentReview",{profileId:profile.id,decision:"DOCUMENTS_REVIEWED",note:"Synthetic review"},422)});
 await check("document review has persisted reviewer and matching receipt",async()=>{
  const before=await row();const r=await invoke("documentReview",doc(before),200);
  assert.ok(contracts.credentialRecorded(r,profile.id,"DOCUMENTS_REVIEWED"));
  assert.ok(contracts.reviewRevisionAdvanced(r.updatedAt,before.updatedAt.toISOString()));
  assert.equal((await row()).certificates.reviewStatus,"DOCUMENTS_REVIEWED");assert.equal((await row()).certificates.reviewedBy,admin.id);assert.equal(await audits(),1);
 });
 await check("previous snapshot cannot approve or reject",async()=>{
  const before=await row();const stale={...approval(before),expectedUpdatedAt:new Date(before.updatedAt.getTime()-1).toISOString()};
  await invoke("review",stale,409);await invoke("documentReview",{...doc(before),expectedUpdatedAt:stale.expectedUpdatedAt},409);
  assert.equal(await audits(),1);
 });
 await check("review transaction rolls back if audit cannot persist",async()=>{
  const before=await row(),n=await audits();
  actor={...actorFor(admin),id:"nonexistent-synthetic-admin"};
  await invoke("review",approval(before),500);
  actor=actorFor(admin);
  const after=await row();assert.equal(after.status,before.status);assert.equal(after.updatedAt.getTime(),before.updatedAt.getTime());assert.equal(await audits(),n);
 });
 await check("concurrent admin decisions permit exactly one revision",async()=>{
  const before=await row(),n=await audits();
  const responses=await Promise.all([routes.review.POST(req(approval(before))),routes.review.POST(req(approval(before,"REJECT")))]);
  assert.deepEqual(responses.map(r=>r.status).sort((a,b)=>a-b),[200,409]);assert.equal(await audits(),n+1);
 });
 await check("fresh approval records status and audit together",async()=>{
  const before=await row(),n=await audits();const d=await invoke("review",approval(before),200);
  assert.ok(contracts.profileRecorded(d,profile.id,"APPROVE"));
  assert.ok(contracts.reviewRevisionAdvanced(d.profile.updatedAt,before.updatedAt.toISOString()));
  assert.equal((await row()).status,"APPROVED");assert.equal(await audits(),n+1);
 });
 await check("revised credential document cannot be reviewed from old snapshot",async()=>{
  const before=await row();
  // A normal provider replaces their credential reference (actual route).
  actor=actorFor(provider);await invoke("evidence",{...credential,referenceUrl:"https://issuer.example.invalid/revised"},200);
  actor=actorFor(admin);const current=await row();assert.equal(current.certificates.reviewStatus,"PENDING");
  await invoke("documentReview",doc(before),409);
  await invoke("documentReview",doc(current),200);
 });
 await check("valid availability slot and duplicate rejection",async()=>{
  actor=actorFor(provider);
  const form={dayOfWeek:day,startTime:"10:00",endTime:"11:00",isHoliday:false,isActive:true,consultationType:"CHAT",status:"ONLINE"};
  await invoke("availability",{...form,endTime:"10:10"},422);
  const out=await invoke("availability",form,201);slot=out.slot;
  await invoke("availability",form,409);
  assert.equal(await prisma.availabilitySlot.count({where:{astrologerProfileId:profile.id}}),1);
 });
 const bookingInput=()=>({astrologerProfileId:profile.id,slotId:slot.id,bookingDate:date,customerName:customer.name,customerEmail:customer.email,question:"Synthetic consultation question only"});
 await check("customer cannot access provider availability mutation",async()=>{
  actor=actorFor(customer);await invoke("availability",{slotId:slot.id},403,"DELETE");
 });
 await check("real booking handler stores pending unpaid booking",async()=>{
  actor=actorFor(customer);const d=await invoke("booking",bookingInput(),201);
  assert.equal(d.booking.status,"REQUESTED");assert.equal(d.booking.paymentStatus,"PENDING");
  assert.equal(Number(d.booking.amount),300);assert.equal(d.emailSent,false);assert.equal(mailCalls,1);
  assert.equal(await prisma.consultationBooking.count({where:{astrologerProfileId:profile.id}}),1);
 });
 await check("duplicate booking refused and no duplicate email",async()=>{
  await invoke("booking",bookingInput(),409);assert.equal(await prisma.consultationBooking.count({where:{astrologerProfileId:profile.id}}),1);assert.equal(mailCalls,1);
 });
 await check("rejected profile not bookable",async()=>{
  actor=actorFor(admin);await invoke("review",approval(await row(),"REJECT"),200);
  actor=actorFor(customer);await invoke("booking",bookingInput(),404);
 });
 await check("unprivileged user cannot register Pandit",async()=>{
  await invoke("pandit",{name:"Synthetic Pandit",region:"Synthetic region",traditions:["ganesh-puja"]},404);
  assert.equal(await prisma.pujaPartner.count(),0);
 });
 await check("admin registers pending Pandit; not public",async()=>{
  actor=actorFor(admin);const d=await invoke("pandit",{name:"Synthetic Pandit",region:"Synthetic region",traditions:["ganesh-puja"]},201);
  partner=d.partner;assert.equal(partner.reviewStatus,"PENDING");assert.equal((await publicPandits()).length,0);
 });
 await check("Pandit requires evidence before verification",async()=>{
  await invoke("pandit",{partnerId:partner.id,expectedUpdatedAt:partner.updatedAt,decision:"VERIFIED",note:"Synthetic review"},422,"PATCH");
 });
 await check("Pandit amendment and stale review protection",async()=>{
  const d=await invoke("pandit",{action:"UPDATE_DETAILS",partnerId:partner.id,expectedUpdatedAt:partner.updatedAt,name:partner.name,region:partner.region,traditions:["ganesh-puja"],evidenceUrl:"https://issuer.example.invalid/pandit",note:"Synthetic reference added"},200,"PATCH");
  await invoke("pandit",{partnerId:partner.id,expectedUpdatedAt:partner.updatedAt,decision:"VERIFIED",note:"Synthetic review"},409,"PATCH");
  partner=d.partner;assert.equal(partner.reviewStatus,"PENDING");
 });
 await check("Pandit verified and public projection omits evidence",async()=>{
  await invoke("pandit",{partnerId:partner.id,expectedUpdatedAt:partner.updatedAt,decision:"VERIFIED",note:"Synthetic isolated review"},200,"PATCH");
  const list=await publicPandits();assert.equal(list.length,1);assert.equal(list[0].id,partner.id);
  assert.deepEqual(Object.keys(list[0]).sort(),["id","name","region","traditions"]);
 });
 await check("suspended Pandit no longer public",async()=>{
  const v=await prisma.pujaPartner.findUniqueOrThrow({where:{id:partner.id}});
  await invoke("pandit",{partnerId:partner.id,expectedUpdatedAt:v.updatedAt.toISOString(),decision:"SUSPENDED",note:"Synthetic suspension"},200,"PATCH");
  assert.equal((await publicPandits()).length,0);
 });
 await check("strict revision readback helper and monotonic clock",async()=>{
  assert.equal(revision.nextProviderReviewRevision(new Date(100),100).getTime(),101);
  assert.equal(contracts.reviewRevisionAdvanced("invalid","2026-01-01T00:00:00Z"),false);
  assert.equal(contracts.reviewRevisionAdvanced("2026-01-01T00:00:00Z","2026-01-01T00:00:00Z"),false);
 });
 const report={status:"PASS",cases:results.length,results,sourceHashes:Object.fromEntries(Object.entries(paths).map(([k,p])=>[p,createHash("sha256").update(readFileSync(p)).digest("hex")])),scope:"Actual route handlers and disposable PostgreSQL persistence; synthetic identity, OTP and email seams. No browser, actual provider onboarding, document file upload, real payment, or production data."};
 console.log("S201_PROVIDER_DB_QA="+JSON.stringify(report));
}finally{await prisma.$disconnect();}
