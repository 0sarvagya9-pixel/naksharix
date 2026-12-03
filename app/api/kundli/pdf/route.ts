import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { cacheGet, cacheSet } from "@/lib/cache";
import { cacheTtl, createHashKey, pdfCacheKey } from "@/lib/report-hash";
import type { KundliReport } from "@/lib/astrology/types";
import { renderBundledKundliPdf } from "@/lib/pdf/kundli-renderer";
import { normalizeKundliPdfData } from "@/lib/kundli/pdf-data";
import { readLanguageFromRequest } from "@/lib/server-language";
import { getCurrentUser } from "@/lib/auth/jwt";
import { canBypassPayment } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db";
import { savedKundliAccessMap } from "@/lib/reports/saved-kundli-access";
import { unwrapSavedKundliReport, hasSavedKundliPayload } from "@/lib/reports/saved-kundli-contract";
import type { Locale } from "@/lib/i18n";
import { kundliPdfErrorCopy, type KundliPdfError } from "@/lib/kundli/download-copy";

const schema=z.object({
 report:z.record(z.string(),z.unknown()).optional(),
 savedReportId:z.string().min(1).max(128).optional(),
 pdfType:z.enum(["FREE","PREMIUM"]).default("FREE"),
 language:z.enum(["en","hi","hinglish"]).optional()
}).strict();
function errorResponse(locale:Locale,code:KundliPdfError,status:number){
 return NextResponse.json({ok:false,error:kundliPdfErrorCopy(locale)[code],code},{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
}
export async function POST(request:NextRequest){
 let language=readLanguageFromRequest(request);
 try{
  const parsed=schema.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return errorResponse(language,"invalidRequest",400);
  const body=parsed.data;
  language=readLanguageFromRequest(request,body.language);
  let reportPayload:Record<string,unknown>|null;
  if(body.pdfType==="PREMIUM"){
   const user=await getCurrentUser();
   if(!user)return errorResponse(language,"signInRequired",401);
   if(!body.savedReportId)return errorResponse(language,"savedReportRequired",403);
   const saved=await prisma.kundliReport.findFirst({where:{id:body.savedReportId,userId:user.id},select:{id:true,reportJson:true}});
   if(!saved)return errorResponse(language,"savedReportNotFound",404);
   if(!canBypassPayment(user)){
    const access=await savedKundliAccessMap(user.id,[saved.id]);
    if(access.get(saved.id)!=="UNLOCKED")return errorResponse(language,"entitlementRequired",403);
   }
   // Premium content is always read from the owned persisted chart. A client
   // cannot attach arbitrary birth data or substitute another report's hash.
   reportPayload=unwrapSavedKundliReport(saved.reportJson);
  }else{
   reportPayload=unwrapSavedKundliReport(body.report);
  }
  if(!reportPayload||!hasSavedKundliPayload(reportPayload))return errorResponse(language,"missingPayload",400);
  language=readLanguageFromRequest(request,body.language??reportPayload.language);
  // Public free PDFs may be reused only for the entire identical payload.
  // Never consult the old caller-controlled hash cache; never cache a paid PDF.
  const version=language==="hi"?"v3:":"v2:";
  const key=body.pdfType==="FREE"?pdfCacheKey(version+createHashKey(reportPayload)+":"+language,"FREE"):null;
  if(key){const cached=await cacheGet<string>(key);if(cached)return pdfResponse(Buffer.from(cached,"base64"),"FREE");}
  const data=normalizeKundliPdfData(reportPayload as unknown as KundliReport);
  const buffer=await renderBundledKundliPdf(data,language,body.pdfType);
  if(key)await cacheSet(key,buffer.toString("base64"),cacheTtl.daily);
  return pdfResponse(buffer,body.pdfType);
 }catch{
  // Do not emit report contents, raw errors or stack traces to clients/logs.
  return errorResponse(language,"generationFailed",500);
 }
}
function pdfResponse(body:Buffer|Uint8Array|ArrayBuffer,pdfType:"FREE"|"PREMIUM"){
 const responseBody=body instanceof ArrayBuffer?body:new Uint8Array(body);
 return new NextResponse(responseBody,{headers:{
  "Content-Type":"application/pdf",
  "Content-Disposition":'attachment; filename="naksharix-'+(pdfType==="PREMIUM"?"premium":"free")+'-kundli-report.pdf"',
  "Cache-Control":"no-store","X-Content-Type-Options":"nosniff"
 }});
}
