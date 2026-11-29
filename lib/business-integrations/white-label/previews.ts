import "server-only";
import type {Prisma,R31ReportPreview} from "@prisma/client";
import {PDFDocument} from "pdf-lib";
import {prisma} from "@/lib/db";
import {lockBusinessTenant} from "@/lib/business-integrations/ledger";
import {generatePremiumReportPdf} from "@/lib/reports/premium-report-generation-service";
import type {AutoReportSlug} from "@/lib/reports/automatic-report-input";
import type {AstrologyLanguage} from "@/lib/astrology/types";
import {activeR31Grant,activeR31Tenant,requireR31Enabled,R31Error} from "./guards";
import {issueApprovedRoyalBrandContext} from "./context";
import {r31Hash} from "./assets";
import {R31_CONSENT,R31_FIXTURE,R31_PREVIEW_DAYS,r31PreviewSchema,type R31PreviewInput} from "./contract";
import {R31_FIXTURE_AS_OF,r31FictionalReport} from "./fixtures";
import {currentR31Source,loadR31SourcePdf} from "./source";
import {brandOwnedRoyalPdf} from "./derivative";
import {purgeExpiredR31Previews} from "./retention";
export {purgeExpiredR31Previews} from "./retention";

export const r31PreviewSelect={id:true,tenantId:true,profileId:true,grantId:true,requestId:true,kind:true,sourceReportId:true,sourceChecksum:true,reportSlug:true,language:true,fixtureVersion:true,asOf:true,status:true,checksum:true,size:true,pageCount:true,errorCode:true,approvedAt:true,expiresAt:true,createdAt:true} as const;
async function activePreviewBinding(db:Prisma.TransactionClient,row:R31ReportPreview,ownerId?:string){
 requireR31Enabled();const tenant=await activeR31Tenant(db,row.tenantId,ownerId);
 await activeR31Grant(db,row.tenantId,row.grantId,row.kind==="OWNED_REPORT");
 if(!await db.r31BrandProfile.findFirst({where:{id:row.profileId,tenantId:row.tenantId,status:"APPROVED",approvedAt:{not:null},approvedById:{not:null}}}))throw new R31Error("Brand approval is no longer active.",403);
 if(row.expiresAt<=new Date()||!["SYNTHETIC","OWNED_REPORT"].includes(row.kind))throw new R31Error("This private file has expired.",403);
 if(row.kind==="OWNED_REPORT"){
  if(!row.sourceReportId||!row.sourceChecksum||!row.sourceSnapshotHash||row.consentVersion!==R31_CONSENT||!row.subjectPermissionAt)throw new R31Error("Source binding is unavailable.",403);
  await currentR31Source(tenant.ownerUserId,row.sourceReportId,{checksum:row.sourceChecksum,snapshotHash:row.sourceSnapshotHash},db);
 }
 return tenant;
}
export async function createR31Preview(ownerId:string,value:R31PreviewInput){
 requireR31Enabled();const input=r31PreviewSchema.parse(value);
 const initialTenant=await activeR31Tenant(prisma,input.tenantId,ownerId);
 await activeR31Grant(prisma,initialTenant.id,undefined,input.kind==="OWNED_REPORT");
 const source=input.kind==="OWNED_REPORT"?await currentR31Source(ownerId,input.sourceReportId):null;
 const sourcePdf=source?await loadR31SourcePdf(source):null;
 const slug=input.kind==="SYNTHETIC"?input.reportSlug:source!.row.reportSlug;
 const language=input.kind==="SYNTHETIC"?input.language:source!.row.language;
 if(!["en","hi","hinglish"].includes(language))throw new R31Error("The source language requires review.",409);
 await purgeExpiredR31Previews();
 const reservation=await prisma.$transaction(async tx=>{
  await lockBusinessTenant(tx,input.tenantId);await activeR31Tenant(tx,input.tenantId,ownerId);const grant=await activeR31Grant(tx,input.tenantId,undefined,input.kind==="OWNED_REPORT");
  const brand=await tx.r31BrandProfile.findFirst({where:{id:input.profileId,tenantId:input.tenantId,status:"APPROVED",approvedAt:{not:null},approvedById:{not:null}}});if(!brand)throw new R31Error("An approved brand version is required.",403);
  const existing=await tx.r31ReportPreview.findUnique({where:{tenantId_requestId:{tenantId:input.tenantId,requestId:input.requestId}}});
  if(existing){
   if(existing.profileId!==input.profileId||existing.kind!==input.kind||existing.reportSlug!==slug||existing.language!==language||existing.sourceReportId!==(input.kind==="OWNED_REPORT"?input.sourceReportId:null))throw new R31Error("Request identifier already belongs to different report inputs.");
   await activePreviewBinding(tx,existing,ownerId);return {row:existing,fresh:false};
  }
  const now=new Date();
  await tx.r31ReportPreview.updateMany({where:{tenantId:input.tenantId,status:"GENERATING",createdAt:{lt:new Date(now.getTime()-10*60*1000)}},data:{status:"FAILED",errorCode:"RENDER_LEASE_EXPIRED",bytes:null}});
  if(await tx.r31ReportPreview.count({where:{tenantId:input.tenantId,status:"GENERATING"}}))throw new R31Error("A report is already being prepared for this tenant.",429);
  if(await tx.r31ReportPreview.count({where:{tenantId:input.tenantId,createdAt:{gte:new Date(now.getTime()-86400000)}}})>=60)throw new R31Error("Daily private preview limit reached.",429);
  if(source)await currentR31Source(ownerId,source.row.id,{checksum:source.row.generatedPdfChecksum!,snapshotHash:source.snapshotHash},tx);
  const row=await tx.r31ReportPreview.create({data:{tenantId:input.tenantId,profileId:brand.id,grantId:grant.id,requestId:input.requestId,kind:input.kind,sourceReportId:source?.row.id,sourceChecksum:source?.row.generatedPdfChecksum,sourceSnapshotHash:source?.snapshotHash,consentVersion:input.kind==="OWNED_REPORT"?R31_CONSENT:null,subjectPermissionAt:input.kind==="OWNED_REPORT"?now:null,reportSlug:slug,language,fixtureVersion:input.kind==="SYNTHETIC"?R31_FIXTURE:null,asOf:sourcePdf?.asOf??R31_FIXTURE_AS_OF,createdById:ownerId,expiresAt:new Date(now.getTime()+R31_PREVIEW_DAYS*86400000)}});return {row,fresh:true};
 });
 if(!reservation.fresh)return {preview:await prisma.r31ReportPreview.findUnique({where:{id:reservation.row.id},select:r31PreviewSelect}),replayed:true};
 const row=reservation.row;
 try{
  const context=await issueApprovedRoyalBrandContext({ownerId,tenantId:row.tenantId,profileId:row.profileId,grantId:row.grantId,kind:input.kind});
  let bytes:Buffer,pageCount:number;
  if(sourcePdf){({bytes,pageCount}=await brandOwnedRoyalPdf(sourcePdf,context));}
  else{
   const prepared=await r31FictionalReport(row.reportSlug as AutoReportSlug,row.language as AstrologyLanguage);
   const generated=await generatePremiumReportPdf({requestId:row.id,templateId:row.reportSlug,status:"ready_for_generation",expectedInputHash:prepared.expectedInputHash,content:prepared.content,automatedInputValidated:true,customerName:prepared.customerName,reportTitle:prepared.title,language:row.language as AstrologyLanguage,brandContext:context});
   if(!generated.generated)throw new R31Error("The Royal report content requires review.");bytes=generated.bytes;pageCount=(await PDFDocument.load(bytes,{updateMetadata:false})).getPageCount();
  }
  if(bytes.length>5_242_880||pageCount<4||pageCount>30)throw new R31Error("The Royal report exceeds its reviewed output bounds.");
  const checksum=r31Hash(bytes);
  const preview=await prisma.$transaction(async tx=>{
   await lockBusinessTenant(tx,row.tenantId);await activePreviewBinding(tx,row,ownerId);
   const changed=await tx.r31ReportPreview.updateMany({where:{id:row.id,tenantId:row.tenantId,status:"GENERATING",bytes:null},data:{status:"PENDING_REVIEW",bytes:Uint8Array.from(bytes),checksum,size:bytes.length,pageCount}});
   if(changed.count!==1)throw new R31Error("Report preparation state changed.");
   return tx.r31ReportPreview.findUniqueOrThrow({where:{id:row.id},select:r31PreviewSelect});
  });
  return {preview,replayed:false};
 }catch(error){await prisma.r31ReportPreview.updateMany({where:{id:row.id,status:"GENERATING"},data:{status:"FAILED",bytes:null,errorCode:"RENDER_OR_APPROVAL_CHANGED"}}).catch(()=>null);throw error;}
}
export async function reviewR31Preview(adminId:string,tenantId:string,previewId:string,checksum:string){
 return prisma.$transaction(async tx=>{
  await lockBusinessTenant(tx,tenantId);const row=await tx.r31ReportPreview.findFirst({where:{id:previewId,tenantId,status:"PENDING_REVIEW",checksum}});
  if(!row?.bytes||r31Hash(row.bytes)!==checksum)throw new R31Error("Private preview or checksum changed.");await activePreviewBinding(tx,row);
  const preview=await tx.r31ReportPreview.update({where:{id:row.id},data:{status:"REVIEWED",approvedById:adminId,approvedAt:new Date()},select:r31PreviewSelect});
  await tx.adminActionLog.create({data:{adminId,action:"business.r31.preview.reviewed",targetType:"R31ReportPreview",targetId:row.id,metadata:{tenantId,profileId:row.profileId,grantId:row.grantId,sourceChecksum:row.sourceChecksum,checksum,kind:row.kind}}});return preview;
 });
}
export async function revokeR31Preview(adminId:string,tenantId:string,previewId:string){
 return prisma.$transaction(async tx=>{
  await lockBusinessTenant(tx,tenantId);const changed=await tx.r31ReportPreview.updateMany({where:{id:previewId,tenantId,status:{not:"REVOKED"}},data:{status:"REVOKED",bytes:null}});
  if(changed.count!==1)throw new R31Error("Private file not found or already revoked.",404);
  await tx.adminActionLog.create({data:{adminId,action:"business.r31.preview.revoked",targetType:"R31ReportPreview",targetId:previewId,metadata:{tenantId}}});return {revoked:true,previewId,tenantId};
 });
}
export async function readR31Preview(actorId:string,id:string,admin=false){
 requireR31Enabled();const row=await prisma.r31ReportPreview.findUnique({where:{id}});if(!row)throw new R31Error("Private file not found.",404);
 return prisma.$transaction(async tx=>{
  await lockBusinessTenant(tx,row.tenantId);const current=await tx.r31ReportPreview.findFirst({where:{id,tenantId:row.tenantId}});
  if(!current?.bytes||!current.checksum||!current.size||!(admin?["PENDING_REVIEW","REVIEWED"]:["REVIEWED"]).includes(current.status))throw new R31Error("Private file awaits review or is unavailable.",403);
  await activePreviewBinding(tx,current,admin?undefined:actorId);
  if(current.bytes.length!==current.size||r31Hash(current.bytes)!==current.checksum)throw new R31Error("Private file integrity check failed.",503);
  return {bytes:Uint8Array.from(current.bytes),id:current.id,checksum:current.checksum,size:current.size,kind:current.kind};
 });
}
