import "server-only";
import type {Locale} from "@/lib/i18n";
import {createMultiscriptText} from "@/lib/pdf/multiscript-text";
import {PDFArray,PDFDict,PDFDocument,PDFHexString,PDFName,PDFNumber,StandardFonts,rgb} from "pdf-lib";
import {assembleAutomaticPaidReport} from "@/lib/reports/automatic-report-content";
import {autoReportSlugSet} from "@/lib/reports/automatic-report-input";
import {generatePremiumReportPdf} from "@/lib/reports/premium-report-generation-service";
import {getManualReportCheckout} from "@/lib/reports/checkout-catalogue";
const sampleCopy={
  en:{prefix:"FICTIONAL SAMPLE",notice:"FICTIONAL SAMPLE - NOT A PERSONAL REPORT",question:"Fictional demonstration only. No actual customer's birth details.",counter:(page:number,pages:number,total:number)=>`Preview ${page} of ${pages} pages | Full report ${total} pages`},
  hi:{prefix:"काल्पनिक नमूना",notice:"काल्पनिक नमूना - व्यक्तिगत रिपोर्ट नहीं",question:"यह उदाहरण काल्पनिक जन्म विवरण पर आधारित है।",counter:(page:number,pages:number,total:number)=>`नमूना पृष्ठ ${page} / ${pages} | पूरी रिपोर्ट ${total} पृष्ठ`},
  hinglish:{prefix:"KALPANIK SAMPLE",notice:"KALPANIK SAMPLE - PERSONAL REPORT NAHI",question:"Yeh namuna kalpanik janm vivaran par aadharit hai.",counter:(page:number,pages:number,total:number)=>`Namuna panna ${page} / ${pages} | Poori report ${total} panne`},
  bn:{prefix:"কাল্পনিক বাংলা খসড়া",notice:"কাল্পনিক নমুনা • সম্পাদকীয় খসড়া",question:"এটি কাল্পনিক জন্মতথ্য দিয়ে তৈরি একটি নমুনা।",counter:(page:number,pages:number,total:number)=>`নমুনা পৃষ্ঠা ${page} / ${pages} | পূর্ণ প্রতিবেদনে ${total} পৃষ্ঠা`},
};
// Fixed fictional demonstration inputs shared by the public renderer and staged sampler.
export function fictionalSampleRequest(slug:string,language:Locale|"bn"){
 if(!autoReportSlugSet.has(slug)||!getManualReportCheckout(slug))throw Error("UNKNOWN_SAMPLE");
 const birth={name:"Fictional Sample A",gender:"female",dateOfBirth:"1992-05-18",timeOfBirth:"08:15",birthPlace:"Delhi, India (example)",latitude:28.6139,longitude:77.209,timezone:5.5};
 const partner={...birth,name:"Fictional Sample B",gender:"male",dateOfBirth:"1991-11-23",timeOfBirth:"17:20",birthPlace:"Mumbai, India (example)",latitude:19.076,longitude:72.8777};
 const extra={confirmed:true as const,partner,partnerPermission:true,...(slug==="baby-name-report"?{guardianPermission:true}:{}),romanName:"Fictional Sample A",candidateNames:["Sample Asha","Sample Anya"]};
 return {slug,birth,extra,question:sampleCopy[language].question,asOfUtc:"2026-11-24T12:00:00Z"};
}
export async function buildFictionalReportSample(slug:string,language:Locale="en"):Promise<Uint8Array>{
 const {birth,extra,question,asOfUtc}=fictionalSampleRequest(slug,language);
 const copy=sampleCopy[language];
 const {title,content}=await assembleAutomaticPaidReport({slug,birth,extra,question,language,now:new Date(asOfUtc)});
 const result=await generatePremiumReportPdf({requestId:"public-sample-"+slug+(language==="en"?"":"-"+language),templateId:slug,status:"ready_for_generation",content,automatedInputValidated:true,reportTitle:copy.prefix+" | "+title,customerName:birth.name,language});
 if(!result.generated)throw Error("SAMPLE_RENDER_UNAVAILABLE");
 return excerptFictionalSample(result.bytes,title,language);
}

export async function excerptFictionalSample(bytes:Uint8Array,title:string,language:Locale|"bn"){
 const copy=sampleCopy[language];
 const source=await PDFDocument.load(bytes);
 if(source.getPageCount()<1)throw Error("EMPTY_SAMPLE");
 const sample=await PDFDocument.create();
 // Remove cross-page references before copying the excerpt. Otherwise copying a
 // contents annotation can pull unselected chapter objects into the sample.
 const indices=Array.from({length:Math.min(3,source.getPageCount())},(_,i)=>i);
 const selected=new Map(indices.map(i=>[source.getPage(i).ref.toString(),i]));
 const availableLinks:{from:number;to:number;rect:number[];top:number;title:string}[]=[];
 for(const i of indices){
  const node=source.getPage(i).node;
  for(const ref of node.Annots()?.asArray()??[]){
   const annotation=source.context.lookup(ref,PDFDict);
   const dest=annotation.lookupMaybe(PDFName.of("Dest"),PDFArray);
   if(!dest||dest.size()<4)continue;
   const to=selected.get(dest.get(0).toString());
   if(to===undefined)continue;
   const bounds=annotation.lookup(PDFName.of("Rect"),PDFArray);
   const rect=[0,1,2,3].map(index=>bounds.lookup(index,PDFNumber).asNumber());
   const title=annotation.lookupMaybe(PDFName.of("Contents"),PDFHexString)?.decodeText()??"";
   availableLinks.push({from:i,to,rect,top:dest.lookup(3,PDFNumber).asNumber(),title});
  }
  node.delete(PDFName.of("Annots"));
 }
 const pages=await sample.copyPages(source,indices);
 for(const link of availableLinks){
  const dict=sample.context.obj({Type:"Annot",Subtype:"Link",Rect:link.rect,Border:[0,0,0],
    Dest:[pages[link.to].ref,"XYZ",0,link.top,0]});
  if(link.title)dict.set(PDFName.of("Contents"),PDFHexString.fromText(link.title));
  pages[link.from].node.addAnnot(sample.context.register(dict));
 }
 const englishFont=language==="en"?await sample.embedFont(StandardFonts.HelveticaBold):undefined;
 const text=englishFont?undefined:await createMultiscriptText(sample,[copy.notice,copy.counter(1,pages.length,source.getPageCount())]);
 function watermark(page:typeof pages[number],label:string,size:number,baseline:number){
  const width=page.getWidth(),white=rgb(1,1,1);
  if(englishFont)page.drawText(label,{x:(width-englishFont.widthOfTextAtSize(label,size))/2,y:baseline,size,font:englishFont,color:white});
  else if(text)text.draw(page,label,(width-text.measure(label,size,"bold"))/2,baseline,size,"bold",white);
 }
 const royalPurple=rgb(0x24/255,0x0d/255,0x3d/255);
 for(const [index,page] of pages.entries()){
  sample.addPage(page);
  const {width,height}=page.getSize();
  const label=copy.notice;
  const pagination=copy.counter(index+1,pages.length,source.getPageCount());
  const size=10;
  page.drawRectangle({x:0,y:height-25,width,height:25,color:royalPurple});
  watermark(page,label,size,height-16);
  // Original source page numbering remains visible, so identify the preview explicitly.
  page.drawRectangle({x:0,y:0,width,height:14,color:royalPurple});
  watermark(page,pagination,8,4);
 }
 sample.setTitle("NAKSHARIX | "+copy.prefix+" | "+title);
 sample.setLanguage(language==="bn"?"bn":language==="hi"?"hi-IN":language==="hinglish"?"hi-Latn-IN":"en-IN");
 if(language==="bn"){
  const fixtureInstant=new Date("2026-11-24T12:00:00Z");
  sample.setCreationDate(fixtureInstant);
  sample.setModificationDate(fixtureInstant);
 }
 sample.setAuthor("NAKSHARIX");
 sample.setSubject(language==="bn"?"স্থির কাল্পনিক জন্মতথ্য দিয়ে তৈরি বাংলা খসড়ার প্রথম তিন পৃষ্ঠা।":"Selected pages from the actual report renderer with fixed fictional inputs; independently certified chart accuracy is not claimed.");
 return sample.save();
}
