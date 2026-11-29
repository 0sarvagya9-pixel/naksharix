import "server-only";
import {Resolver} from "node:dns/promises";
import {randomBytes,timingSafeEqual} from "node:crypto";
import {isIP} from "node:net";
import {domainToASCII} from "node:url";
import {prisma} from "@/lib/db";
import type {Prisma} from "@prisma/client";
import {lockBusinessTenant} from "@/lib/business-integrations/ledger";
import {activeR31Grant,activeR31Tenant,requireR31Enabled,R31Error} from "./guards";
import {r31Hash} from "./assets";
import {R31_DNS_CHALLENGE_MS,R31_DNS_VERIFIED_MS,R31_SCOPE} from "./contract";

export function canonicalR31Host(value:unknown):string|null{
 if(typeof value!=="string"||value!==value.trim()||value.length>253||/[\s/:\\@?#*\u0000-\u001f]/u.test(value))return null;
 const host=domainToASCII(value.toLowerCase().replace(/\.$/,""));
 if(!host||host.length>253||isIP(host)||!host.includes(".")||host.split(".").some(s=>!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(s)))return null;
 if(/(?:^|\.)(localhost|local|internal|lan|home|invalid|test|onion)$/.test(host)||/(?:^|\.)naksharix\.com$/.test(host)||/^\d+(?:\.\d+)+$/.test(host))return null;
 return host;
}
const challengeDigest=(tenantId:string,host:string,version:number,value:string)=>r31Hash([tenantId,host,String(version),value].join("\n"));
const publicClaim={id:true,tenantId:true,hostname:true,status:true,challengeVersion:true,challengeExpiresAt:true,verifiedAt:true,verifiedUntil:true,revokedAt:true,createdAt:true} as const;
export {publicClaim as r31DomainSelect};
async function lockHost(db:Prisma.TransactionClient,hostname:string){await db.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${hostname}),hashtext('naksharix-r31-domain'))::text`;}
function activeProofWhere(hostname:string,now:Date):Prisma.R31DomainClaimWhereInput{return {hostname,status:"VERIFIED",verifiedUntil:{gt:now},tenant:{status:"ACTIVE",contractExpiresAt:{gt:now},r31ReportGrants:{some:{scope:R31_SCOPE,status:"ACTIVE",expiresAt:{gt:now}}}}};}
async function protectVerifiedOwner(db:Prisma.TransactionClient,hostname:string,tenantId:string){
 const active=await db.r31DomainClaim.findFirst({where:activeProofWhere(hostname,new Date()),select:{tenantId:true}});
 if(active&&active.tenantId!==tenantId)throw new R31Error("This hostname has another active verified owner.");
}
async function resolvePublicTxt(host:string):Promise<string[][]>{
 const resolver=new Resolver({timeout:2000,tries:1});
 const timeout=setTimeout(()=>resolver.cancel(),2500);
 try{return await resolver.resolveTxt(host);}finally{clearTimeout(timeout);resolver.cancel();}
}
export async function claimR31Domain(ownerId:string,tenantId:string,hostname:string){
 requireR31Enabled();const host=canonicalR31Host(hostname);if(!host)throw new R31Error("Use a public hostname without a URL, port or wildcard.",422);
 return prisma.$transaction(async tx=>{
  await lockBusinessTenant(tx,tenantId);await activeR31Tenant(tx,tenantId,ownerId);await activeR31Grant(tx,tenantId);
  await lockHost(tx,host);await protectVerifiedOwner(tx,host,tenantId);
  if(await tx.r31DomainClaim.findUnique({where:{tenantId_hostname:{tenantId,hostname:host}}}))throw new R31Error("Refresh this tenant's existing hostname challenge.");
  if(await tx.r31DomainClaim.count({where:{tenantId}})>=5)throw new R31Error("Domain claim limit reached.",429);
  const value="naksharix-r31="+randomBytes(32).toString("base64url"),expiry=new Date(Date.now()+R31_DNS_CHALLENGE_MS);
  const claim=await tx.r31DomainClaim.create({data:{tenantId,hostname:host,challengeHash:challengeDigest(tenantId,host,1,value),challengeExpiresAt:expiry},select:publicClaim});
  return {claim,challenge:{recordName:"_naksharix-branding."+host,type:"TXT" as const,value,expiresAt:expiry},customHostActive:false};
 });
}
export async function rotateR31DomainChallenge(ownerId:string,tenantId:string,claimId:string){
 requireR31Enabled();return prisma.$transaction(async tx=>{
  await lockBusinessTenant(tx,tenantId);await activeR31Tenant(tx,tenantId,ownerId);await activeR31Grant(tx,tenantId);
  const existing=await tx.r31DomainClaim.findFirst({where:{id:claimId,tenantId}});if(!existing)throw new R31Error("Domain claim not found.",404);
  await lockHost(tx,existing.hostname);await protectVerifiedOwner(tx,existing.hostname,tenantId);
  const version=existing.challengeVersion+1,value="naksharix-r31="+randomBytes(32).toString("base64url"),expiry=new Date(Date.now()+R31_DNS_CHALLENGE_MS);
  const claim=await tx.r31DomainClaim.update({where:{id:claimId},data:{status:"PENDING",challengeVersion:version,challengeHash:challengeDigest(tenantId,existing.hostname,version,value),challengeExpiresAt:expiry,verifiedUntil:null,revokedAt:null,lastAttemptAt:null},select:publicClaim});
  return {claim,challenge:{recordName:"_naksharix-branding."+claim.hostname,type:"TXT" as const,value,expiresAt:expiry},customHostActive:false};
 });
}
/** Resolver injection is server-side for deterministic tests; request bodies cannot select DNS servers. */
export async function verifyR31Domain(ownerId:string,tenantId:string,claimId:string,version:number,resolveTxt:((host:string)=>Promise<string[][]>)=resolvePublicTxt){
 requireR31Enabled();
 const claimed=await prisma.$transaction(async tx=>{
  await lockBusinessTenant(tx,tenantId);await activeR31Tenant(tx,tenantId,ownerId);await activeR31Grant(tx,tenantId);
  const row=await tx.r31DomainClaim.findFirst({where:{id:claimId,tenantId,status:"PENDING",challengeVersion:version,challengeExpiresAt:{gt:new Date()}}});
  if(!row?.challengeHash||!/^[a-f0-9]{64}$/.test(row.challengeHash))throw new R31Error("Issue a fresh, unexpired DNS challenge.");
  await lockHost(tx,row.hostname);await protectVerifiedOwner(tx,row.hostname,tenantId);
  if(row.lastAttemptAt&&Date.now()-row.lastAttemptAt.getTime()<10000)throw new R31Error("Wait before checking DNS again.",429);
  await tx.r31DomainClaim.update({where:{id:row.id},data:{lastAttemptAt:new Date()}});return row;
 });
 let records:string[][];
 try{records=await resolveTxt("_naksharix-branding."+claimed.hostname);}catch{throw new R31Error("DNS did not return a verifiable TXT record. The domain is not active.",503);}
 const match=Array.isArray(records)&&records.length<=32&&records.some(parts=>{
  if(!Array.isArray(parts)||parts.length>16||parts.some(s=>typeof s!=="string"||s.length>255))return false;
  const value=parts.join("");if(!/^naksharix-r31=[A-Za-z0-9_-]{43}$/.test(value))return false;
  return timingSafeEqual(Buffer.from(challengeDigest(tenantId,claimed.hostname,version,value),"hex"),Buffer.from(claimed.challengeHash!,"hex"));
 });
 return prisma.$transaction(async tx=>{
  await lockBusinessTenant(tx,tenantId);const tenant=await activeR31Tenant(tx,tenantId,ownerId),grant=await activeR31Grant(tx,tenantId);
  await lockHost(tx,claimed.hostname);
  const row=await tx.r31DomainClaim.findFirst({where:{id:claimId,tenantId,status:"PENDING",challengeVersion:version,challengeHash:claimed.challengeHash,challengeExpiresAt:{gt:new Date()}}});
  if(!row)throw new R31Error("DNS challenge changed or expired during verification.");
  if(!match)return {verified:false,claim:await tx.r31DomainClaim.findUnique({where:{id:claimId},select:publicClaim}),customHostActive:false};
  await protectVerifiedOwner(tx,row.hostname,tenantId);
  const now=new Date(),until=new Date(Math.min(now.getTime()+R31_DNS_VERIFIED_MS,tenant.contractExpiresAt.getTime(),grant.expiresAt.getTime()));
  // A correct fresh DNS proof may retire stale ownership, never an active owner.
  // Keep the prior tenant's immutable claim/history; do not transfer its row.
  const prior=await tx.r31DomainClaim.findFirst({where:{hostname:row.hostname,status:"VERIFIED",id:{not:claimId}},select:{id:true,tenantId:true}});
  if(prior){
   const retired=await tx.r31DomainClaim.updateMany({where:{id:prior.id,status:"VERIFIED",NOT:activeProofWhere(row.hostname,now)},data:{status:"REVOKED",revokedAt:now,verifiedUntil:null,challengeHash:null,challengeExpiresAt:null}});
   if(retired.count!==1)throw new R31Error("Verified hostname ownership changed. Check again.");
   await tx.auditLog.create({data:{actorId:ownerId,actorRole:"USER",action:"business.r31.domain.stale-proof-replaced",targetType:"R31DomainClaim",targetId:prior.id,metadata:{hostname:row.hostname,previousTenantId:prior.tenantId,newTenantId:tenantId,newClaimId:claimId}}});
  }
  const claim=await tx.r31DomainClaim.update({where:{id:claimId},data:{status:"VERIFIED",verifiedAt:now,verifiedUntil:until,challengeHash:null,challengeExpiresAt:null},select:publicClaim});
  return {verified:true,claim,customHostActive:false};
 });
}
export async function revokeR31Domain(ownerId:string,tenantId:string,claimId:string){
 return prisma.$transaction(async tx=>{
  await lockBusinessTenant(tx,tenantId);
  if(!await tx.businessTenant.findFirst({where:{id:tenantId,ownerUserId:ownerId}}))throw new R31Error("Domain claim not found.",404);
  const existing=await tx.r31DomainClaim.findFirst({where:{id:claimId,tenantId},select:{hostname:true}});if(!existing)throw new R31Error("Domain claim not found.",404);
  await lockHost(tx,existing.hostname);
  const row=await tx.r31DomainClaim.updateMany({where:{id:claimId,tenantId,status:{not:"REVOKED"}},data:{status:"REVOKED",revokedAt:new Date(),verifiedUntil:null,challengeHash:null,challengeExpiresAt:null}});
  if(row.count!==1)throw new R31Error("Domain claim not found or already revoked.",404);return {revoked:true,claimId,tenantId};
 });
}
/** Ownership evidence only. This function is deliberately not called by middleware or host routing. */
export async function lookupVerifiedR31Domain(hostname:string){
 if(!requireLookupEnabled())return null;const host=canonicalR31Host(hostname);if(!host)return null;
 const row=await prisma.r31DomainClaim.findFirst({where:{hostname:host,status:"VERIFIED",verifiedUntil:{gt:new Date()}},select:publicClaim});if(!row)return null;
 try{await activeR31Tenant(prisma,row.tenantId);await activeR31Grant(prisma,row.tenantId);return {...row,customHostActive:false as const};}catch{return null;}
}
function requireLookupEnabled(){try{requireR31Enabled();return true;}catch{return false;}}
