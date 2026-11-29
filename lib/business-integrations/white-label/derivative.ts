import "server-only";
import {readFile} from "node:fs/promises";
import path from "node:path";
import {rgb,PDFOperator,PDFOperatorNames,PDFName,PDFHexString,type PDFDocument,type PDFPage,type PDFFont,type RGB} from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import regeneratorRuntime from "@babel/runtime/regenerator";
import {verifyRoyalPdf} from "@/lib/reports/report-quality";
import {resolveApprovedRoyalBrandContext,type ApprovedRoyalBrandContext} from "./context";
import type {loadR31SourcePdf} from "./source";

/** Only loadR31SourcePdf admits a supported fixed-slot layout. Original content streams,
 * pages, links and calculation instant are preserved; no astrology is recalculated. */
export async function brandOwnedRoyalPdf(source:Awaited<ReturnType<typeof loadR31SourcePdf>>,context:ApprovedRoyalBrandContext){
 const brand=await resolveApprovedRoyalBrandContext(context),pdf:PDFDocument=source.pdf;
 const runtime=globalThis as typeof globalThis&{regeneratorRuntime?:unknown};runtime.regeneratorRuntime??=regeneratorRuntime;pdf.registerFontkit(fontkit);
 const [latin,indic,logo]=await Promise.all([
  pdf.embedFont(await readFile(path.join(process.cwd(),"node_modules/@fontsource/noto-serif/files/noto-serif-latin-700-normal.woff")),{subset:true}),
  pdf.embedFont(await readFile(path.join(process.cwd(),"public/fonts/NotoSansDevanagari-Bold.ttf")),{subset:true}),
  pdf.embedPng(brand.logoBytes)
 ]);
 const segmenter=new Intl.Segmenter("hi",{granularity:"grapheme"});
 const fontFor=(text:string)=>/[\u0900-\u097f\u200c\u200d]/u.test(text)?indic:latin;
 const runs=(value:string)=>{const result:{text:string;font:PDFFont}[]=[];for(const {segment:text} of segmenter.segment(value)){const font=fontFor(text),last=result[result.length-1];if(last?.font===font)last.text+=text;else result.push({text,font});}return result;};
 const width=(size:number)=>runs(brand.name).reduce((sum,run)=>sum+run.font.widthOfTextAtSize(run.text,size),0);
 function drawMixed(page:PDFPage,value:string,x:number,y:number,size:number,color:RGB){
  const shaped=/[\u0900-\u097f]/u.test(value);if(shaped)page.pushOperators(PDFOperator.of(PDFOperatorNames.BeginMarkedContentSequence,[PDFName.of("Span"),"<< /ActualText "+PDFHexString.fromText(value).toString()+" >>"]));
  for(const run of runs(value)){page.drawText(run.text,{x,y,size,font:run.font,color});x+=run.font.widthOfTextAtSize(run.text,size);}
  if(shaped)page.pushOperators(PDFOperator.of(PDFOperatorNames.EndMarkedContent));
 }
 const W=595.28,H=841.89,M=44,CW=W-2*M,iv=rgb(1,253/255,247/255),wine=rgb(36/255,13/255,61/255),gold=rgb(198/255,154/255,77/255),glow=rgb(241/255,208/255,140/255),muted=rgb(89/255,74/255,96/255);
 const pages=pdf.getPages();
 pages.forEach((page,index)=>{
  if(index===0){
   // Slots end before subtitle at174; report title/identity begin at493/597.
   page.drawRectangle({x:M,y:H-169,width:CW,height:85,color:wine,borderColor:gold,borderWidth:.5});
   const image=logo.scaleToFit(96,38);page.drawImage(logo,{x:(W-image.width)/2,y:H-126,width:image.width,height:image.height});
   const size=Math.min(23,(CW-60)/width(1));drawMixed(page,brand.name,(W-width(size))/2,H-137-size,size,glow);
   const label="Powered by Naksharix",size2=9;page.drawText(label,{x:(W-latin.widthOfTextAtSize(label,size2))/2,y:H-203,size:size2,font:latin,color:glow});
  }else{
   // Slots do not cover right-aligned PRIVATE REPORT or the content rule at68.
   page.drawRectangle({x:M-1,y:H-58,width:340,height:40,color:iv});
   const image=logo.scaleToFit(30,21);page.drawImage(logo,{x:M,y:H-45,width:image.width,height:image.height});
   const size=Math.min(11,300/width(1));drawMixed(page,brand.name,M+36,H-26-size,size,wine);
   // Body baseline remains above66; footer rule at44 and page number at right are retained.
   page.drawRectangle({x:M-1,y:20,width:390,height:23,color:iv});
   const footer=(source.language==="hi"?"निजी रिपोर्ट":source.language==="hinglish"?"Niji report":"Private report")+" | Powered by Naksharix";drawMixed(page,footer,M,26.3,7.7,muted);
  }
 });
 const title=brand.name+source.title.slice("NAKSHARIX".length)+" | Powered by Naksharix";pdf.setTitle(title);
 const bytes=Buffer.from(await pdf.save({useObjectStreams:true}));
 await verifyRoyalPdf(bytes,source.receipt,title);
 await resolveApprovedRoyalBrandContext(context);
 return {bytes,pageCount:pages.length};
}
