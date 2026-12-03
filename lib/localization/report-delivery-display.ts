import "server-only";
import {reportDeliveryCopy,type ReportDeliveryMessage} from "@/lib/reports/delivery-copy";
import {privatePreviewRows} from "./private-preview";
import {requestPublicCopy} from "./request-public-copy";

export type ReportDeliveryDisplay = {code:string;labels:Partial<Record<ReportDeliveryMessage,string>>};

export function reportDeliveryDisplay(code:string|undefined):ReportDeliveryDisplay|undefined{
 if(!code)return;
 const rows=privatePreviewRows(code);
 if(!rows)return;
 const english=reportDeliveryCopy("en");
 const labels:ReportDeliveryDisplay["labels"]={};
 for(const key of Object.keys(english) as ReportDeliveryMessage[]){
  const entry=rows["report.delivery."+key];
  if(entry?.[0]===english[key])labels[key]=entry[1];
 }
 return Object.keys(labels).length ? {code,labels} : undefined;
}

export async function requestReportDeliveryDisplay(){
 if(!process.env.NAKSHARIX_PRIVATE_LOCALIZATION_PREVIEW_DIR)return;
 const {preview}=await requestPublicCopy();
 return reportDeliveryDisplay(preview?.code);
}
