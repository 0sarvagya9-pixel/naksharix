import "server-only";
import {prisma} from "@/lib/db";
import {lockBusinessTenant} from "@/lib/business-integrations/ledger";
import {activeR31Grant,activeR31Tenant,requireR31Enabled,R31Error} from "./guards";
import {normalizeR31Logo,r31Hash} from "./assets";
import {R31_SCOPE,type R31AdminAction,type R31OwnerAction} from "./contract";

export const r31BrandSelect={id:true,tenantId:true,version:true,displayName:true,licenceReference:true,assetHash:true,status:true,approvedAt:true,revokedAt:true,createdAt:true} as const;
export const r31GrantSelect={id:true,tenantId:true,scope:true,contractReference:true,allowOwnedReportDerivatives:true,expiresAt:true,status:true,createdAt:true} as const;
export async function createR31Brand(ownerId:string,input:Extract<R31OwnerAction,{action:"brand-draft"}>){
 requireR31Enabled();await activeR31Tenant(prisma,input.tenantId,ownerId);await activeR31Grant(prisma,input.tenantId);
 const asset=await normalizeR31Logo(input.logo);
 return prisma.$transaction(async tx=>{
  await lockBusinessTenant(tx,input.tenantId);await activeR31Tenant(tx,input.tenantId,ownerId);await activeR31Grant(tx,input.tenantId);
  if(await tx.r31BrandProfile.count({where:{tenantId:input.tenantId}})>=50)throw new R31Error("Brand version limit reached.",429);
  const stored=await tx.r31BrandAsset.findUnique({where:{tenantId_sha256:{tenantId:input.tenantId,sha256:asset.sha256}}});
  if(stored&&r31Hash(stored.bytes)!==asset.sha256)throw new R31Error("Stored logo integrity check failed.",503);
  if(!stored)await tx.r31BrandAsset.create({data:{tenantId:input.tenantId,...asset}});
  const latest=await tx.r31BrandProfile.findFirst({where:{tenantId:input.tenantId},orderBy:{version:"desc"},select:{version:true}});
  return tx.r31BrandProfile.create({data:{tenantId:input.tenantId,version:(latest?.version??0)+1,displayName:input.displayName,licenceReference:input.licenceReference,assetHash:asset.sha256,createdById:ownerId},select:r31BrandSelect});
 });
}
export async function grantR31Reports(adminId:string,input:Extract<R31AdminAction,{action:"grant"}>){
 requireR31Enabled();const expires=new Date(input.expiresAt);
 return prisma.$transaction(async tx=>{
  await lockBusinessTenant(tx,input.tenantId);const tenant=await activeR31Tenant(tx,input.tenantId);
  if(expires<=new Date()||expires>tenant.contractExpiresAt||expires.getTime()>Date.now()+366*86400000)throw new R31Error("Grant expiry must be within the active contract and one year.",422);
  await tx.r31ReportGrant.updateMany({where:{tenantId:input.tenantId,status:"ACTIVE"},data:{status:"REVOKED",revokedAt:new Date()}});
  const grant=await tx.r31ReportGrant.create({data:{tenantId:input.tenantId,scope:R31_SCOPE,contractReference:input.contractReference,allowOwnedReportDerivatives:input.allowOwnedReportDerivatives,expiresAt:expires,approvedById:adminId},select:r31GrantSelect});
  await tx.adminActionLog.create({data:{adminId,action:"business.r31.scope.approved",targetType:"R31ReportGrant",targetId:grant.id,metadata:{tenantId:input.tenantId,scope:R31_SCOPE,allowOwnedReportDerivatives:input.allowOwnedReportDerivatives,existingApiKeysUnchanged:true}}});return grant;
 });
}
export async function revokeR31Grant(adminId:string,tenantId:string,grantId:string){
 return prisma.$transaction(async tx=>{await lockBusinessTenant(tx,tenantId);
  const changed=await tx.r31ReportGrant.updateMany({where:{id:grantId,tenantId,status:"ACTIVE"},data:{status:"REVOKED",revokedAt:new Date()}});
  if(changed.count!==1)throw new R31Error("Active grant not found.",404);
  await tx.adminActionLog.create({data:{adminId,action:"business.r31.scope.revoked",targetType:"R31ReportGrant",targetId:grantId,metadata:{tenantId}}});return {revoked:true,grantId,tenantId};
 });
}
export async function approveR31Brand(adminId:string,input:Extract<R31AdminAction,{action:"brand-approve"}>){
 requireR31Enabled();return prisma.$transaction(async tx=>{
  await lockBusinessTenant(tx,input.tenantId);await activeR31Tenant(tx,input.tenantId);await activeR31Grant(tx,input.tenantId);
  const row=await tx.r31BrandProfile.findFirst({where:{id:input.profileId,tenantId:input.tenantId,status:"DRAFT",assetHash:input.assetHash,licenceReference:input.licenceReference},include:{asset:true}});
  if(!row||r31Hash(row.asset.bytes)!==input.assetHash)throw new R31Error("Brand version, licence reference or asset changed.");
  const brand=await tx.r31BrandProfile.update({where:{id:row.id},data:{status:"APPROVED",approvedById:adminId,approvedAt:new Date()},select:r31BrandSelect});
  await tx.adminActionLog.create({data:{adminId,action:"business.r31.brand.approved",targetType:"R31BrandProfile",targetId:brand.id,metadata:{tenantId:input.tenantId,version:brand.version,assetHash:brand.assetHash,licenceReviewed:true,attributionConfirmed:true}}});return brand;
 });
}
export async function revokeR31Brand(actorId:string,tenantId:string,profileId:string,admin=false){
 return prisma.$transaction(async tx=>{await lockBusinessTenant(tx,tenantId);
  if(!admin&&!await tx.businessTenant.findFirst({where:{id:tenantId,ownerUserId:actorId}}))throw new R31Error("Brand not found.",404);
  const changed=await tx.r31BrandProfile.updateMany({where:{id:profileId,tenantId,status:{not:"REVOKED"}},data:{status:"REVOKED",revokedById:actorId,revokedAt:new Date()}});
  if(changed.count!==1)throw new R31Error("Brand not found or already revoked.",404);
  return {revoked:true,profileId,tenantId};
 });
}
