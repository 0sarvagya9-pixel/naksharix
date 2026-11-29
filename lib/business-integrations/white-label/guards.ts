import "server-only";
import type {Prisma} from "@prisma/client";
import type {z} from "zod";
import {prisma} from "@/lib/db";
import {env} from "@/lib/env";
import {getBusinessOwnerAdmin} from "@/lib/business-integrations/owner";
import {fail,handleApiError,validateJson} from "@/lib/api";
import {R31_SCOPE} from "./contract";

export class R31Error extends Error {
 constructor(public code:string,public status=409){super(code);this.name="R31Error";}
}
export const r31Enabled=()=>env.B2B_INTEGRATION_ENABLED==="true"&&env.B2B_WHITE_LABEL_ENABLED==="true";
export function requireR31Enabled(){if(!r31Enabled())throw new R31Error("Branding workspace is unavailable.",503);}
export function r31ApiError(error:unknown){return error instanceof R31Error?fail(error.message,error.status):handleApiError(error);}
export async function r31SchemaReady(){
 try{const [r]=await prisma.$queryRaw<{ready:boolean}[]>`SELECT to_regclass('public."R31BrandAsset"') IS NOT NULL AND to_regclass('public."R31BrandProfile"') IS NOT NULL AND to_regclass('public."R31ReportGrant"') IS NOT NULL AND to_regclass('public."R31DomainClaim"') IS NOT NULL AND to_regclass('public."R31ReportPreview"') IS NOT NULL
  AND EXISTS (SELECT 1 FROM pg_index WHERE indexrelid=to_regclass('public."R31DomainClaim_verified_hostname_key"') AND indisunique AND indpred IS NOT NULL)
  AND (SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal AND tgenabled='O' AND tgname IN ('R31BrandAsset_immutable','R31BrandProfile_bound','R31ReportGrant_bound','R31DomainClaim_bound','R31ReportPreview_bound'))=5
  AND (SELECT count(*) FROM pg_constraint WHERE contype='f' AND condeferrable AND condeferred AND conname IN ('R31BrandProfile_tenantId_assetHash_fkey','R31ReportPreview_profileId_tenantId_fkey','R31ReportPreview_grantId_tenantId_fkey'))=3 AS ready`;return r?.ready===true;}catch{return false;}
}
export const r31ApprovalAdmin=getBusinessOwnerAdmin;
export async function activeR31Tenant(db:Prisma.TransactionClient,tenantId:string,ownerId?:string){
 const tenant=await db.businessTenant.findFirst({where:{id:tenantId,...(ownerId?{ownerUserId:ownerId}:{}),status:"ACTIVE",contractExpiresAt:{gt:new Date()}}});
 if(!tenant)throw new R31Error("Active tenant contract not found.",403);
 return tenant;
}
export async function activeR31Grant(db:Prisma.TransactionClient,tenantId:string,grantId?:string,derivative=false){
 const grant=await db.r31ReportGrant.findFirst({where:{tenantId,...(grantId?{id:grantId}:{}),scope:R31_SCOPE,status:"ACTIVE",expiresAt:{gt:new Date()},...(derivative?{allowOwnedReportDerivatives:true}:{})},orderBy:{createdAt:"desc"}});
 if(!grant)throw new R31Error("An active approved report-branding scope is required.",403);
 return grant;
}
export async function readR31Json<T extends z.ZodTypeAny>(request:Request,schema:T){
 const maximum=1_450_000,declared=request.headers.get("content-length");
 if(declared&&(!/^\d+$/.test(declared)||Number(declared)>maximum))throw new R31Error("Request is too large.",413);
 const reader=request.body?.getReader(),parts:Uint8Array[]=[];let length=0;
 if(reader)try{for(;;){const next=await reader.read();if(next.done)break;length+=next.value.byteLength;if(length>maximum){await reader.cancel();throw new R31Error("Request is too large.",413);}parts.push(next.value);}}finally{reader.releaseLock();}
 const bytes=Buffer.concat(parts),headers=new Headers(request.headers);headers.delete("content-length");
 return validateJson(new Request(request.url,{method:"POST",headers,body:bytes.toString("utf8")}),schema);
}
