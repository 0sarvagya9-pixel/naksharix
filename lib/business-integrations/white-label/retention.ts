import "server-only";
import {prisma} from "@/lib/db";
import {r31SchemaReady} from "./guards";

/** Authenticated maintenance also purges after the feature has been disabled. */
export async function purgeExpiredR31Previews(){
 const changed=await prisma.r31ReportPreview.updateMany({where:{expiresAt:{lte:new Date()},OR:[{bytes:{not:null}},{status:"GENERATING"}]},data:{bytes:null,status:"EXPIRED"}});
 return changed.count;
}
export async function runR31PreviewRetention(){
 if(!await r31SchemaReady())return {available:false,purged:0};
 return {available:true,purged:await purgeExpiredR31Previews()};
}
