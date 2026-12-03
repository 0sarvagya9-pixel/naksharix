import "server-only";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import path from "node:path";
import {languagePreviewEnabled} from "@/lib/localization/preview-availability";
import {autoReportSlugSet} from "@/lib/reports/automatic-report-input";
import {getActiveAstrologyProviderName} from "@/lib/astrology/provider";
import {publicReportSampleAvailable} from "@/lib/reports/public-intake";
import receipt from "./bengali-sample-receipt.json";

function eligible(slug:string){
 return (process.env.NODE_ENV!=="production" || process.env.VERCEL_ENV==="preview") && languagePreviewEnabled() && autoReportSlugSet.has(slug) && publicReportSampleAvailable(slug,getActiveAstrologyProviderName());
}

export async function getBengaliSample(slug:string):Promise<Uint8Array|null>{
 if(!eligible(slug))return null;
 const item=receipt.samples.find(row=>row.sku===slug);
 if(receipt.locale!=="bn" || receipt.profile!=="fixed-fictional-v1" || !item || item.pages!==3)return null;
 try{
  const bytes=await readFile(path.join(process.cwd(),"artifacts","royal-sample-previews","bn",item.sha256,slug+".pdf"));
  if(bytes.length!==item.bytes || createHash("sha256").update(bytes).digest("hex")!==item.sha256)return null;
  return bytes;
 }catch{return null;}
}
