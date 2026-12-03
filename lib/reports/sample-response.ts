import type {Locale} from "@/lib/i18n";
import {autoReportSlugSet} from "@/lib/reports/automatic-report-input";
import {publicReportSampleAvailable} from "@/lib/reports/public-intake";
import {getActiveAstrologyProviderName} from "@/lib/astrology/provider";
import {buildFictionalReportSample} from "@/lib/reports/fictional-sample";

export async function publicSampleResponse(slug:string,language:Locale){
 if(!autoReportSlugSet.has(slug))return new Response("Sample not found",{status:404});
 if(!publicReportSampleAvailable(slug,getActiveAstrologyProviderName()))return new Response("Sample unavailable",{status:503});
 // Build fails visibly if a supported sample cannot be generated. No placeholder PDF.
 const bytes=await buildFictionalReportSample(slug,language);
 return fictionalSampleResponse(bytes,slug,language,"public, max-age=3600");
}
export function fictionalSampleResponse(bytes:Uint8Array,slug:string,language:Locale|"bn",cache:string){
 return new Response(new Uint8Array(bytes),{headers:{"Content-Type":"application/pdf","Content-Language":language==="hinglish"?"hi-Latn":language,"Content-Disposition":`inline; filename="naksharix-${slug}${language==="en"?"":"-"+language}-fictional-sample.pdf"`,"X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff","Cache-Control":cache}});
}
