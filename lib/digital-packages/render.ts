import "server-only";
import {PDFDocument,rgb,type PDFPage,type RGB} from "pdf-lib";
import {assembleAutomaticPaidReport} from "@/lib/reports/automatic-report-content";
import {generatePremiumReportPdf} from "@/lib/reports/premium-report-generation-service";
import {reportItemSchema,nameItemSchema,marriageItemSchema,studyItemSchema} from "@/lib/digital-packages/input";
import {compareBusinessNames} from "@/lib/digital-packages/business-names";
import {referenceReminderEvents} from "@/lib/calendar/reminder-contract";
import {createMultiscriptText} from "@/lib/pdf/multiscript-text";
import {MakeTime} from "astronomy-engine";
import {resolveDashaBirthInstant} from "@/lib/astrology/core-calculations";
import {lahiriMoonLongitude} from "@/lib/astrology/own-engine/lahiri-moon";
import {nakshatraFromLongitude} from "@/lib/astrology/own-engine/nakshatra";
import {calculatePremiumPanchang} from "@/lib/astrology/premium-engine/panchang";
import { businessEditionCopy } from "./business-edition-copy";
import { businessDocumentLanguageTag, isRegionalBusinessLocale, type RegionalBusinessLocale } from "./business-editions";
import {calendarReflection} from "@/lib/numerology";
import type {Locale} from "@/lib/i18n";
import {translateAstroValue} from "@/lib/kundli/chart-mapping";
import {editorialDate,editorialTerm} from "@/lib/reports/editorial-display";
import {documentCopy,planningChapters} from "./package-document-copy";
import {studyWorkbookChapters} from "@/lib/learning/study-editions";
import {marriageChapters,type WorkbookChapter} from "@/lib/digital-packages/workbooks";
import {packageRenderReceipt} from "./render-receipt";

const INK=rgb(.19,.15,.17),WINE=rgb(.42,.13,.22),GOLD=rgb(.7,.52,.24),PAPER=rgb(.99,.97,.94),MUTED=rgb(.35,.30,.32),WHITE=rgb(1,1,1);
const W=595.28,H=841.89,LEFT=48,RIGHT=48,WIDTH=W-LEFT-RIGHT;
type Block={kind:"page"}|{kind:"text";text:string;size:number;heavy:boolean;heading:boolean;color:RGB};
function preparePages(title:string){
 const blocks:Block[]=[];
 function paragraph(text:string,size=11,heavy=false,color=INK){blocks.push({kind:"text",text,size,heavy,color,heading:false});}
 function heading(text:string){blocks.push({kind:"text",text,size:17,heavy:true,color:WINE,heading:true});}
 function newPage(){blocks.push({kind:"page"});}
 heading(title);
 return {blocks,paragraph,heading,newPage};
}
async function simpleDocument(title:string,write:(doc:ReturnType<typeof preparePages>)=>void,language:Locale|RegionalBusinessLocale="en"){
 const copy=isRegionalBusinessLocale(language)?businessEditionCopy[language]:documentCopy(language);
 const pdf=await PDFDocument.create();
 pdf.setTitle("Naksharix | "+title);pdf.setAuthor("Naksharix");pdf.setLanguage(businessDocumentLanguageTag(language));
 const doc=preparePages(title);write(doc);
 const samples=doc.blocks.flatMap(b=>b.kind==="text"?[b.text]:[]);
 const fonts=await createMultiscriptText(pdf,[copy.library,copy.footer,...samples]);
 let page:PDFPage,y=0;
 function start(){
  page=pdf.addPage([W,H]);page.drawRectangle({x:0,y:0,width:W,height:H,color:PAPER});
  page.drawRectangle({x:0,y:H-60,width:W,height:60,color:WINE});
  page.drawRectangle({x:LEFT,y:H-63,width:WIDTH,height:2,color:GOLD});
  fonts.draw(page,copy.library,LEFT,H-36,12,"bold",WHITE);y=H-99;
 }
 start();
 for(const b of doc.blocks){
  if(b.kind==="page"){start();continue;}
  if(b.heading&&y<130)start();
  const kind=b.heavy?"bold":"body";
  for(const line of fonts.wrap(b.text,WIDTH,b.size,kind)){
   if(y<75)start();
   fonts.draw(page!,line,LEFT,y,b.size,kind,b.color);y-=b.size*1.5;
  }
  y-=9;
 }
 const pages=pdf.getPages();
 pages.forEach((p,i)=>{
  p.drawLine({start:{x:LEFT,y:49},end:{x:W-RIGHT,y:49},thickness:.7,color:GOLD});
  fonts.draw(p,copy.footer,LEFT,32,8,"body",MUTED);
  const counter=(i+1)+" / "+pages.length;
  fonts.draw(p,counter,W-RIGHT-fonts.measure(counter,8),32,8,"body",MUTED);
 });
 return Buffer.from(await pdf.save({useObjectStreams:true}));
}
function workbook(title:string,chapters:WorkbookChapter[],language:Locale="en"){
 const copy=documentCopy(language);
 return simpleDocument(title,doc=>{
  doc.paragraph(language==="hi"?"नक्षारिक्स की मौलिक अध्ययन सामग्री। यह चिंतन और अभ्यास के लिए है। इससे वैज्ञानिक भविष्यवाणी या पेशेवर योग्यता प्राप्त नहीं होती।":language==="hinglish"?"Naksharix ki maulik adhyayan samagri. Yeh chintan aur abhyas ke liye hai. Isse scientific prediction ya professional qualification nahi milti.":"Original Naksharix study material. For reflective learning, not a scientific prediction, professional qualification or substitute for qualified advice.");
  doc.heading(language==="hi"?"इस पुस्तिका का उपयोग":language==="hinglish"?"Workbook ka istemaal":"How to use this workbook");doc.paragraph(language==="hi"?"एक अध्याय पढ़ें और अभ्यास स्वयं हल करें। फिर उत्तर की व्याख्या से मिलाएँ। अनिश्चित विवरण दर्ज करें और गणना, परंपरा और प्रमाण की पहचान करें।":language==="hinglish"?"Ek chapter padhein aur abhyas khud karein. Phir jawaab ki vyakhya se milaayein. Anishchit inputs likhein aur calculation, parampara aur pramaan pehchaanein.":"Read one chapter, complete its exercise independently, then compare with the answer explanation. Mark uncertain inputs and distinguish arithmetic, tradition and evidence.");
  doc.heading(copy.contents);chapters.forEach(c=>doc.paragraph(c.title));
  for(const c of chapters){doc.newPage();doc.heading(c.title);c.body.forEach(p=>doc.paragraph(p));doc.heading(copy.practice);doc.paragraph(c.exercise);doc.paragraph(copy.notes+":");for(let i=0;i<3;i++)doc.paragraph("________________________________________________________________");
   doc.heading(copy.answer);doc.paragraph(c.answer);}
 },language);
}
export async function renderPackageItem(item:{id:string;kind:string;privateInput:unknown},referenceDate:Date){
 if(item.kind==="reference-calendar-2027")return simpleDocument("2027 India-reference Calendar",doc=>{doc.paragraph("Reviewed dates only. Verify the local Panchang and current official notices. No booking or guaranteed muhurat. Manage optional reminders in your private account at www.naksharix.com/reference-reminders.");for(const e of referenceReminderEvents()){doc.paragraph(e.date+" | "+e.name,11,true);doc.paragraph("Reference: "+e.sourceUrl,9);}});
 if(item.kind==="study-workbook"){
  const {language}=studyItemSchema.parse(item.privateInput);
  const titles={en:"Understanding Your Kundli",hi:"अपनी कुंडली समझें",hinglish:"Apni Kundli samjhein"};
  return workbook(titles[language],studyWorkbookChapters(language),language);
 }
 if(item.kind==="marriage-workbook"){
  // Previously sold orders only stored the English workbook marker.
  const raw=item.privateInput;
  if(raw&&typeof raw==="object"&&Object.keys(raw).length===1&&"language" in raw&&raw.language==="en")
   return workbook("Marriage Planning Workbook",marriageChapters);
  const {language,people,ceremony}=marriageItemSchema.parse(raw),copy=documentCopy(language);
  const chapters=planningChapters(language);
  return simpleDocument(copy.marriage,doc=>{
   doc.paragraph(copy.for+" "+people.map(person=>person.name).join(" / "),13,true);doc.paragraph(copy.together);
   doc.heading(copy.birthStars);
   for(const person of people){
    const instant=resolveDashaBirthInstant(person);
    const star=nakshatraFromLongitude(lahiriMoonLongitude(MakeTime(instant)));
    doc.paragraph(person.name+" — "+editorialTerm(star.name,language)+" / "+copy.pada+" "+star.pada);
   }
   doc.paragraph(copy.verifyStars);
   doc.heading(copy.contents);
   if(ceremony)doc.paragraph(copy.ceremony);
   chapters.forEach(c=>doc.paragraph(c.title));
   if(ceremony){
    const timing=calculatePremiumPanchang(ceremony);
    doc.newPage();doc.heading(copy.ceremony);doc.paragraph(editorialDate(timing.date,language)+" | "+timing.location+" | "+timing.timezone);
    doc.paragraph(copy.lunar+" — "+[translateAstroValue(timing.paksha,language,"paksha"),translateAstroValue(timing.tithi,language,"tithi"),translateAstroValue(timing.nakshatra,language,"nakshatra")].join(" / "));
    doc.paragraph(copy.sun+" — "+(timing.sunrise??copy.unavailable)+" / "+(timing.sunset??copy.unavailable));
    doc.paragraph(copy.abhijit+" — "+(timing.abhijitMuhurat??copy.unavailable));
    doc.paragraph(copy.rahu+" — "+(timing.rahuKaal??copy.unavailable));doc.paragraph(copy.windowNote);
   }
   for(const c of chapters){
    doc.newPage();doc.heading(c.title);c.body.forEach(p=>doc.paragraph(p));
    doc.heading(copy.practice);doc.paragraph(c.exercise);
    doc.paragraph(copy.notes);for(let i=0;i<3;i++)doc.paragraph("____________________________________________________________");
    doc.heading(copy.answer);doc.paragraph(c.answer);
   }
  },language);
 }
 if(item.kind==="business-name"){
  const {names,language="en",documentLocale}=nameItemSchema.parse(item.privateInput);
  const rows=compareBusinessNames(names);
  const edition=documentLocale ? businessEditionCopy[documentLocale] : undefined;
  const copy=edition ?? documentCopy(language);
  const digits=new Intl.NumberFormat(documentLocale ?? "en",{useGrouping:false});
  return simpleDocument(copy.business,doc=>{
   doc.paragraph(copy.convention);doc.paragraph(copy.mappings);
   doc.paragraph("1 AIJQY | 2 BKR | 3 CGLS | 4 DMT | 5 EHNX | 6 UVW | 7 OZ | 8 FP".replace(/\d/g,d=>digits.format(Number(d))));
   doc.heading(copy.summary);doc.paragraph(copy.legend);
   for(const row of rows)doc.paragraph(row.name+" | "+copy.pythagorean+" "+digits.format(row.pythagoreanTotal)+" / "+digits.format(row.pythagoreanRoot)+" | "+copy.chaldean+" "+digits.format(row.chaldeanTotal)+" / "+digits.format(row.chaldeanRoot),11,true);
   for(const row of rows){
    doc.newPage();doc.heading(row.name);
    for(const system of ["pythagorean","chaldean"] as const){
     const total=system==="pythagorean"?row.pythagoreanTotal:row.chaldeanTotal;
     const root=system==="pythagorean"?row.pythagoreanRoot:row.chaldeanRoot;
     const meaning=edition ? edition.meanings[root-1] : calendarReflection(root,language).meaning;
     doc.heading(copy[system]+" "+digits.format(total)+" / "+digits.format(root));
     doc.paragraph(row.breakdown.map(x=>x.letter+"="+digits.format(x[system])).join(" + "));
     doc.paragraph(meaning);
    }
    doc.paragraph(row.pythagoreanRoot===row.chaldeanRoot?copy.same:copy.different);
   }
   doc.newPage();doc.heading(copy.checklist);doc.paragraph(copy.test);doc.paragraph(copy.registry);
  },documentLocale ?? language);
 }
 const input=reportItemSchema.parse(item.privateInput);
 const assembled=await assembleAutomaticPaidReport({slug:item.kind,...input,now:referenceDate});
 const result=await generatePremiumReportPdf({requestId:"package-"+item.id,templateId:item.kind,status:"ready_for_generation",content:assembled.content,automatedInputValidated:true,reportTitle:assembled.title,customerName:input.birth.name,language:input.language});
 if(!result.generated)throw Error("PACKAGE_RENDER_UNAVAILABLE");
 return result.bytes;
}

// Attest the existing product-specific renderer's actual bytes without
// rewriting PDF metadata or changing the approved page design.
export async function renderBoundPackageItem(item:{id:string;kind:string;privateInput:unknown},referenceDate:Date){
  const bytes=await renderPackageItem(item,referenceDate);
  if(bytes.length<100||bytes.length>8*1024*1024||bytes.subarray(0,5).toString("ascii")!=="%PDF-")throw Error("PACKAGE_PDF_INVALID");
  const pdf=await PDFDocument.load(bytes,{updateMetadata:false});
  const pages=pdf.getPages();
  if(!pdf.getTitle()||!pages.length||pages.some(p=>!p.node.Contents()||Math.abs(p.getWidth()-W)>1||Math.abs(p.getHeight()-H)>1))throw Error("PACKAGE_PDF_STRUCTURE_INVALID");
  return {bytes,receipt:packageRenderReceipt(item,referenceDate,bytes)};
}
