import {publicSampleResponse} from "@/lib/reports/sample-response";
import {AUTO_REPORT_SLUGS} from "@/lib/reports/automatic-report-input";
import {publicReportSampleAvailable} from "@/lib/reports/public-intake";
import {getActiveAstrologyProviderName} from "@/lib/astrology/provider";
export const runtime="nodejs";
export const dynamic="force-static";
export const dynamicParams=false;
export function generateStaticParams(){return AUTO_REPORT_SLUGS.filter(slug=>publicReportSampleAvailable(slug,getActiveAstrologyProviderName())).map(slug=>({slug}));}
export async function GET(_request:Request,{params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 return publicSampleResponse(slug,"en");
}
