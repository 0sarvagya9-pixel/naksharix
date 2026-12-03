import {getBengaliSample} from "@/lib/reports/bengali-sample";
import {fictionalSampleResponse} from "@/lib/reports/sample-response";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(_request:Request,{params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const bytes=await getBengaliSample(slug);
 if(!bytes)return new Response("Sample not found",{status:404,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});
 return fictionalSampleResponse(bytes,slug,"bn","private, no-store");
}
