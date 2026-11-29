import "server-only";
import type {Prisma} from "@prisma/client";
import {PDFDocument,PDFName,PDFString} from "pdf-lib";
import {prisma} from "@/lib/db";
import {hasCurrentPaidReportEntitlement} from "@/lib/reports/paid-entitlement";
import {decodeAutomaticReportInput,needsOriginalGuardianConfirmation,AUTO_REPORT_SLUGS,checkAutomaticInputs,checkDateNameReportInputs} from "@/lib/reports/automatic-report-input";
import {reportIntakeScope} from "@/lib/reports/public-intake";
import {reportQualityInputHash,verifyRoyalPdf} from "@/lib/reports/report-quality";
import {ROYAL_BRANDING_LAYOUT,ROYAL_LAYOUT_PDF_KEY,ROYAL_INPUT_PDF_KEY,ROYAL_AS_OF_PDF_KEY} from "@/lib/reports/royal-layout";
import {loadReportPdf} from "@/lib/storage/report-storage";
import {R31Error} from "./guards";
import {r31Hash} from "./assets";

export async function currentR31Source(ownerId:string,id:string,expected?:{checksum:string;snapshotHash:string},db:Prisma.TransactionClient=prisma){
 const row=await db.reportRequest.findFirst({where:{id,userId:ownerId,adminBypass:false,status:{in:["GENERATED","READY_FOR_DELIVERY","SENT","DELIVERED"]}},include:{_count:{select:{revisions:true}}}});
 if(!row||!(AUTO_REPORT_SLUGS as readonly string[]).includes(row.reportSlug)||!row.generatedPdfChecksum||!row.generatedPdfSize||row.generatedPdfSize>5_242_880||!row.generatedAt||row._count.revisions!==0||(!row.generatedPdfBytes&&!row.generatedPdfStorageKey)||!await hasCurrentPaidReportEntitlement(row,db))throw new R31Error("An unchanged, currently entitled original Royal report is required.",403);
 const envelope=decodeAutomaticReportInput(row.concern);
 if(!envelope||envelope.extra.confirmed!==true||needsOriginalGuardianConfirmation(row)||(row.reportSlug==="couple-kundli"&&envelope.extra.partnerPermission!==true))throw new R31Error("The source report permissions require review.",403);
 const validate=reportIntakeScope(row.reportSlug).dateNameOnly?checkDateNameReportInputs:checkAutomaticInputs;
 const checked=validate(row.reportSlug,{name:row.fullName,gender:row.gender??undefined,dateOfBirth:row.dateOfBirth,timeOfBirth:row.timeOfBirth,birthPlace:row.birthPlace,latitude:row.latitude,longitude:row.longitude,timezone:row.timezone},envelope.extra);
 if(!checked.ok||(row.language!=="en"&&row.language!=="hi"&&row.language!=="hinglish"))throw new R31Error("The source report inputs require review.",403);
 const expectedInputHash=reportQualityInputHash({slug:row.reportSlug,birth:checked.birth,extra:checked.extra,question:envelope.question,language:row.language});
 const snapshotHash=r31Hash(JSON.stringify({userId:row.userId,paymentId:row.paymentId,reportSlug:row.reportSlug,language:row.language,checksum:row.generatedPdfChecksum,size:row.generatedPdfSize,storageDriver:row.generatedPdfStorageDriver,storageKey:row.generatedPdfStorageKey,fullName:row.fullName,gender:row.gender,dateOfBirth:row.dateOfBirth,timeOfBirth:row.timeOfBirth,birthPlace:row.birthPlace,latitude:row.latitude,longitude:row.longitude,timezone:row.timezone,concern:row.concern}));
 if(expected&&(expected.checksum!==row.generatedPdfChecksum||expected.snapshotHash!==snapshotHash))throw new R31Error("The source report changed. Create a fresh reviewed derivative.",403);
 return {row,snapshotHash,expectedInputHash};
}
export async function loadR31SourcePdf(source:Awaited<ReturnType<typeof currentR31Source>>){
 const row=source.row,bytes=Buffer.from(await loadReportPdf({storageDriver:row.generatedPdfStorageDriver,storageKey:row.generatedPdfStorageKey,databaseBytes:row.generatedPdfBytes,expectedChecksum:row.generatedPdfChecksum}));
 if(bytes.length!==row.generatedPdfSize||r31Hash(bytes)!==row.generatedPdfChecksum)throw new R31Error("Source PDF integrity check failed.",503);
 const pdf=await PDFDocument.load(bytes,{updateMetadata:false}),layout=pdf.catalog.lookupMaybe(PDFName.of(ROYAL_LAYOUT_PDF_KEY),PDFString)?.decodeText();
 const title=pdf.getTitle()??"",receipt=pdf.getKeywords()??"";
 if(layout!==ROYAL_BRANDING_LAYOUT||!title.startsWith("NAKSHARIX | ")||!title.endsWith(" | "+row.id)||!/^naksharix-royal-qc-v1-[a-f0-9]{64}$/.test(receipt)||pdf.getPageCount()<4||pdf.getPageCount()>30)throw new R31Error("This historical or unknown PDF layout has no supported branding provenance.",409);
 const inputHash=pdf.catalog.lookupMaybe(PDFName.of(ROYAL_INPUT_PDF_KEY),PDFString)?.decodeText(),asOf=pdf.catalog.lookupMaybe(PDFName.of(ROYAL_AS_OF_PDF_KEY),PDFString)?.decodeText();
 if(inputHash!==source.expectedInputHash||!asOf||!Number.isFinite(Date.parse(asOf)))throw new R31Error("Stored PDF input or calculation provenance does not match the original report.",409);
 await verifyRoyalPdf(bytes,receipt,title);return {bytes,pdf,receipt,title,language:row.language,asOf:new Date(asOf)};
}
