import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";
import { sourceLoader } from "./qa-browser-module-loader.mjs";
const {NextRequest}=createRequire(import.meta.url)("next/server");
assert.equal(process.env.DATABASE_URL,"postgresql://postgres:postgres@127.0.0.1:5432/naksharix_s201_documents?schema=public");
assert.equal(process.env.S201_DISPOSABLE_DB,"1");
const prisma=new PrismaClient();
let actor=null,limited=false,scanEnabled=true,scanResult="clean",scanCalls=0;
const load=sourceLoader({"server-only":{},"@/lib/astrologers/document-scan":{providerDocumentIntakeEnabled:()=>scanEnabled,scanProviderPdf:async()=>{scanCalls++;return scanResult;}},"@/lib/db":{prisma},"@/lib/auth/jwt":{getCurrentUser:async()=>actor},"@/lib/rate-limit":{rateLimit:async()=>({allowed:!limited})},"@/lib/monitoring/logger":{logger:{error(){},warn(){},info(){}}}});
const route=load("app/api/provider-credential-document/route.ts");
const pub=load("app/api/puja/partners/route.ts");
const results=[];
const now=new Date();
const fake=u=>({...u,effectiveRole:u.role,isAdminLogin:false,canBypassPayment:false});
const hash=b=>createHash("sha256").update(b).digest("hex");
function pdf(label){
 const body="BT /F1 12 Tf 20 40 Td ("+label+") Tj ET";
 const objects=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Count 1 /Kids [3 0 R] >>","<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>","<< /Length "+body.length+" >>\nstream\n"+body+"\nendstream"];
 let text="%PDF-1.7\n",offsets=[];
 objects.forEach((o,i)=>{offsets.push(text.length);text+=(i+1)+" 0 obj\n"+o+"\nendobj\n"});
 const xref=text.length;
 text+="xref\n0 6\n0000000000 65535 f \n"+offsets.map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
 return new TextEncoder().encode(text);
}
const a=pdf("Synthetic only A"),b=pdf("Synthetic only B");
const consent="provider-certificate-pdf-v1";
let owner,other,admin,profile,partner;
const endpoint=(kind,id,download=false)=>"http://127.0.0.1:3000/api/provider-credential-document?kind="+kind+"&id="+encodeURIComponent(id)+(download?"&download=1":"");
const request=(kind,id,method="GET",opts={})=>{
 const headers={};
 if(opts.revision)headers["x-provider-document-revision"]=opts.revision;
 if(method==="POST"){headers["Content-Type"]=opts.type??"application/pdf";if(opts.consent!==false)headers["x-provider-document-consent"]=consent;if(opts.length!==undefined)headers["Content-Length"]=String(opts.length);}
 return new NextRequest(endpoint(kind,id,opts.download),{method,headers,...(method==="POST"?{body:opts.bytes??a}:{})});
};
async function call(kind,id,method,status,opts={}){const r=await route[method](request(kind,id,method,opts));assert.equal(r.status,status,method+" "+kind+" "+(await r.clone().text()).slice(0,300));return r;}
async function meta(kind,id){return (await (await call(kind,id,"GET",200)).json()).data}
async function check(name,fn){await fn();results.push(name);console.log("PASS "+name);}
const profileRow=()=>prisma.astrologerProfile.findUniqueOrThrow({where:{id:profile.id}});
const partnerRow=()=>prisma.pujaPartner.findUniqueOrThrow({where:{id:partner.id}});
const ar=(await prisma.$queryRaw`SELECT current_database() AS name`)[0];assert.equal(ar.name,"naksharix_s201_documents");
try{
 owner=await prisma.user.create({data:{email:"certificate-owner@example.invalid",name:"Synthetic certificate owner",role:"ASTROLOGER",emailVerified:now,emailVerifiedAt:now}});
 other=await prisma.user.create({data:{email:"certificate-other@example.invalid",name:"Synthetic other",role:"ASTROLOGER",emailVerified:now}});
 admin=await prisma.user.create({data:{email:"certificate-admin@example.invalid",name:"Synthetic administrator",role:"ADMIN"}});
 profile=await prisma.astrologerProfile.create({data:{userId:owner.id,displayName:"Synthetic professional",status:"APPROVED",approvedAt:now,certificates:{evidence:{credentialName:"Synthetic certificate",issuer:"Synthetic issuer",issuedYear:2025,referenceUrl:"https://example.invalid/reference"},reviewStatus:"DOCUMENTS_REVIEWED",reviewedAt:now.toISOString(),reviewedBy:admin.id}}});
 partner=await prisma.pujaPartner.create({data:{name:"Synthetic Pandit",region:"Synthetic region",traditions:["ganesh-puja"],evidenceUrl:"https://example.invalid/partner",reviewStatus:"VERIFIED",reviewedAt:now,reviewedById:admin.id,reviewNote:"Synthetic review"}});
 await check("actual migration installed three integrity checks",async()=>{
  const rows=await prisma.$queryRaw`SELECT conname FROM pg_constraint WHERE conrelid = '"ProviderCredentialDocument"'::regclass AND contype='c'`;
  assert.equal(rows.length,3);
  const values={bytes:a,sha256:hash(a),sizeBytes:a.length,consentVersion:consent,submittedById:owner.id,consentedAt:now,scanEngine:"ClamAV",scannedAt:now};
  await assert.rejects(()=>prisma.providerCredentialDocument.create({data:values}));
  await assert.rejects(()=>prisma.providerCredentialDocument.create({data:{...values,astrologerProfileId:profile.id,pujaPartnerId:partner.id}}));
  await assert.rejects(()=>prisma.providerCredentialDocument.create({data:{...values,astrologerProfileId:profile.id,sizeBytes:1}}));
  await assert.rejects(()=>prisma.providerCredentialDocument.create({data:{...values,astrologerProfileId:profile.id,sha256:"not-a-digest"}}));
  assert.equal(await prisma.providerCredentialDocument.count(),0);
 });
 await check("anonymous and unrelated owner denied",async()=>{actor=null;await call("astrologer",profile.id,"GET",404);actor=fake(other);await call("astrologer",profile.id,"GET",404);await call("astrologer",profile.id,"POST",404,{revision:profile.updatedAt.toISOString()});});
 actor=fake(owner);
 await check("owner initially sees only empty metadata",async()=>{const d=await meta("astrologer",profile.id);assert.equal(d.document,null);assert.equal(d.kind,"astrologer");assert.equal(d.targetId,profile.id);await call("astrologer",profile.id,"GET",404,{download:true})});
 await check("invalid, oversized and nonconsensual uploads refused",async()=>{
  const revision=(await meta("astrologer",profile.id)).providerRevision;
  await call("astrologer",profile.id,"POST",422,{revision,consent:false});
  await call("astrologer",profile.id,"POST",422);
  await call("astrologer",profile.id,"POST",415,{revision,type:"text/html"});
  await call("astrologer",profile.id,"POST",422,{revision,bytes:new TextEncoder().encode("not a PDF")});
  await call("astrologer",profile.id,"POST",413,{revision,bytes:new Uint8Array(1048577)});
  await call("astrologer",profile.id,"POST",413,{revision,length:1048577});
  await call("astrologer",profile.id,"POST",422,{revision,length:a.length+1});
  limited=true;await call("astrologer",profile.id,"POST",429,{revision});limited=false;
  assert.equal(await prisma.providerCredentialDocument.count(),0);
  assert.equal((await profileRow()).status,"APPROVED");
 });
 await check("disabled intake or rejected scan never persists a document",async()=>{
  const revision=(await meta("astrologer",profile.id)).providerRevision,n=scanCalls;
  scanEnabled=false;assert.equal((await meta("astrologer",profile.id)).intakeEnabled,false);
  await call("astrologer",profile.id,"POST",503,{revision});assert.equal(scanCalls,n);
  scanEnabled=true;scanResult="infected";await call("astrologer",profile.id,"POST",422,{revision});
  scanResult="unavailable";await call("astrologer",profile.id,"POST",503,{revision});
  scanResult="clean";assert.equal(scanCalls,n+2);
  assert.equal(await prisma.providerCredentialDocument.count(),0);assert.equal((await profileRow()).status,"APPROVED");
 });
 let firstRevision;
 await check("owner upload saves exact PDF, consent receipt and resets reviews",async()=>{
  firstRevision=(await meta("astrologer",profile.id)).providerRevision;
  const d=(await (await call("astrologer",profile.id,"POST",200,{revision:firstRevision})).json()).data;
  assert.equal(d.recorded,true);assert.equal(d.document.sha256,hash(a));assert.equal(d.document.sizeBytes,a.length);assert.equal(d.targetId,profile.id);
  assert.equal("bytes" in d.document,false);assert.ok(Date.parse(d.providerRevision)>Date.parse(firstRevision));
  const saved=await prisma.providerCredentialDocument.findUniqueOrThrow({where:{astrologerProfileId:profile.id}});
  assert.equal(saved.consentVersion,consent);assert.equal(saved.submittedById,owner.id);assert.equal(saved.scanEngine,"ClamAV");assert.ok(saved.scannedAt instanceof Date);assert.equal(hash(saved.bytes),hash(a));
  const p=await profileRow();assert.equal(p.status,"PENDING_REVIEW");assert.equal(p.approvedAt,null);assert.equal(p.certificates.reviewStatus,"PENDING");assert.equal(p.certificates.evidence.referenceUrl,"https://example.invalid/reference");
 });
 await check("owner and admin download only as private attachment",async()=>{
  for(const user of [owner,admin]){actor=fake(user);const r=await call("astrologer",profile.id,"GET",200,{download:true});assert.equal(r.headers.get("content-type"),"application/pdf");assert.match(r.headers.get("content-disposition"),/^attachment;/);assert.match(r.headers.get("cache-control"),/no-store/);assert.equal(r.headers.get("x-content-type-options"),"nosniff");assert.equal(hash(new Uint8Array(await r.arrayBuffer())),hash(a));}
 });
 await check("another provider cannot download or delete",async()=>{actor=fake(other);await call("astrologer",profile.id,"GET",404,{download:true});await call("astrologer",profile.id,"DELETE",404,{revision:firstRevision})});
 await check("admin cannot impersonate an astrologer upload",async()=>{actor=fake(admin);await call("astrologer",profile.id,"POST",404,{revision:(await meta("astrologer",profile.id)).providerRevision})});
 actor=fake(owner);
 await check("stale upload or delete cannot overwrite newer evidence",async()=>{await call("astrologer",profile.id,"POST",409,{revision:firstRevision,bytes:b});await call("astrologer",profile.id,"DELETE",409,{revision:firstRevision});assert.equal((await meta("astrologer",profile.id)).document.sha256,hash(a))});
 await check("replacement preserves one record and exact new bytes",async()=>{
  const revision=(await meta("astrologer",profile.id)).providerRevision;
  await call("astrologer",profile.id,"POST",200,{revision,bytes:b});
  assert.equal(await prisma.providerCredentialDocument.count({where:{astrologerProfileId:profile.id}}),1);
  assert.equal((await meta("astrologer",profile.id)).document.sha256,hash(b));
 });
 await check("corrupted document cannot be downloaded",async()=>{
  const where={astrologerProfileId:profile.id};
  await prisma.providerCredentialDocument.update({where,data:{sha256:"0".repeat(64)}});
  await call("astrologer",profile.id,"GET",503,{download:true});
  await prisma.providerCredentialDocument.update({where,data:{sha256:hash(b)}});
 });
 await check("owner removal clears current attachment but not reference",async()=>{
  const revision=(await meta("astrologer",profile.id)).providerRevision;await call("astrologer",profile.id,"DELETE",200,{revision});
  assert.equal((await meta("astrologer",profile.id)).document,null);await call("astrologer",profile.id,"GET",404,{download:true});assert.equal((await profileRow()).certificates.evidence.referenceUrl,"https://example.invalid/reference");
 });
 await check("Pandit attachments are restricted to administrators",async()=>{await call("pandit",partner.id,"GET",404);await call("pandit",partner.id,"POST",404,{revision:partner.updatedAt.toISOString()})});
 actor=fake(admin);
 await check("admin Pandit upload invalidates prior verification and persists private audit",async()=>{
  const revision=(await meta("pandit",partner.id)).providerRevision;
  await call("pandit",partner.id,"POST",200,{revision});
  const p=await partnerRow();assert.equal(p.reviewStatus,"PENDING");assert.equal(p.reviewedAt,null);assert.equal(p.evidenceUrl,"https://example.invalid/partner");
  const audit=await prisma.adminActionLog.findFirstOrThrow({where:{targetId:partner.id,action:"PROVIDER_CERTIFICATE_REPLACED"}});
  assert.equal(audit.adminId,admin.id);assert.equal(audit.metadata.sha256,hash(a));
  const stored=await prisma.providerCredentialDocument.findUniqueOrThrow({where:{pujaPartnerId:partner.id}});
  assert.equal(stored.submittedById,admin.id);
 });
 await check("private attachments never appear in public Pandit response",async()=>{
  await prisma.pujaPartner.update({where:{id:partner.id},data:{reviewStatus:"VERIFIED",reviewedAt:new Date(),reviewedById:admin.id}});
  const r=await pub.GET();assert.equal(r.status,200);const list=(await r.json()).data.partners;
  const p=list.find(x=>x.id===partner.id);assert.ok(p);assert.deepEqual(Object.keys(p).sort(),["id","name","region","traditions"]);
 });
 await check("admin removal is audited and resets Pandit review",async()=>{
  const revision=(await meta("pandit",partner.id)).providerRevision;await call("pandit",partner.id,"DELETE",200,{revision});
  assert.equal((await partnerRow()).reviewStatus,"PENDING");assert.equal(await prisma.providerCredentialDocument.count(),0);
  assert.equal(await prisma.adminActionLog.count({where:{targetId:partner.id,action:"PROVIDER_CERTIFICATE_REMOVED"}}),1);
 });
 console.log("S201_PRIVATE_CERTIFICATE_QA="+JSON.stringify({status:"PASS",cases:results.length,results,scope:"Actual private PDF handlers, real disposable PostgreSQL, original schema plus new SQL migration; synthetic identities and documents only. No browser, real provider onboarding, production storage or real identity verification. The scan verdict is an explicit isolated seam; actual ClamAV engine integration is separately exercised."}));
}finally{await prisma.$disconnect();}
