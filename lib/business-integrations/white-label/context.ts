import "server-only";
import {prisma} from "@/lib/db";
import {activeR31Grant,activeR31Tenant,requireR31Enabled,R31Error} from "./guards";
import {brandNameSchema,R31_MAX_ASSET_BYTES} from "./contract";
import {r31Hash} from "./assets";

declare const approval:unique symbol;
export type ApprovedRoyalBrandContext=Readonly<{[approval]:true}>;
type ApprovalRecord={ownerId:string;tenantId:string;profileId:string;grantId:string;kind:"SYNTHETIC"|"OWNED_REPORT"};
const issued=new WeakMap<object,ApprovalRecord>();
export type RoyalRenderBrand={name:string;logoBytes:Uint8Array;assetHash:string;version:number;synthetic:boolean};

/** Capability is process-local and opaque; JSON/client-supplied lookalikes cannot be used. */
export async function issueApprovedRoyalBrandContext(record:ApprovalRecord):Promise<ApprovedRoyalBrandContext>{
 const token=Object.freeze({}) as ApprovedRoyalBrandContext;issued.set(token,{...record});
 try{await resolveApprovedRoyalBrandContext(token);return token;}catch(error){issued.delete(token);throw error;}
}
/** Revalidation before AND after generation prevents revoked approval escaping during rendering. */
export async function resolveApprovedRoyalBrandContext(context:ApprovedRoyalBrandContext):Promise<RoyalRenderBrand>{
 requireR31Enabled();const record=context&&typeof context==="object"?issued.get(context):undefined;
 if(!record)throw new R31Error("A server-approved branding context is required.",403);
 await activeR31Tenant(prisma,record.tenantId,record.ownerId);
 await activeR31Grant(prisma,record.tenantId,record.grantId,record.kind==="OWNED_REPORT");
 const profile=await prisma.r31BrandProfile.findFirst({where:{id:record.profileId,tenantId:record.tenantId,status:"APPROVED",approvedAt:{not:null},approvedById:{not:null}},include:{asset:true}});
 if(!profile||!brandNameSchema.safeParse(profile.displayName).success||profile.licenceReference.length<5)throw new R31Error("Approved brand version is unavailable.",403);
 const asset=profile.asset;
 if(asset.mimeType!=="image/png"||asset.size!==asset.bytes.length||asset.size>R31_MAX_ASSET_BYTES||asset.width<8||asset.width>512||asset.height<8||asset.height>512||r31Hash(asset.bytes)!==profile.assetHash)throw new R31Error("Approved logo integrity check failed.",503);
 return {name:profile.displayName,logoBytes:Uint8Array.from(asset.bytes),assetHash:profile.assetHash,version:profile.version,synthetic:record.kind==="SYNTHETIC"};
}
