import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {randomUUID} from "node:crypto";
import {require,prisma,env,scenario,rejects,post,expectStatus,setIdentity,setup,approvedBrand,receipt,evidence} from "./qa-business-white-label-support.mjs";

const {PDFDocument,PDFArray,PDFRawStream,PDFName,PDFString,decodePDFRawStream}=require("pdf-lib");
const {AUTO_REPORT_SLUGS,encodeAutomaticReportInput}=require("@/lib/reports/automatic-report-input");
const {r31FictionalInput,r31FictionalReport,R31_FIXTURE_AS_OF}=require("@/lib/business-integrations/white-label/fixtures");
const {generatePremiumReportPdf,getPremiumReportPublicDeliveryStatus}=require("@/lib/reports/premium-report-generation-service");
const {ROYAL_LAYOUT_PDF_KEY,ROYAL_INPUT_PDF_KEY,ROYAL_AS_OF_PDF_KEY}=require("@/lib/reports/royal-layout");
const {getManualReportCheckout}=require("@/lib/reports/checkout-catalogue");
const {verifyReportContent}=require("@/lib/reports/report-quality");
const {recordSignedRefundReceipt}=require("@/lib/payments/refund-evidence");
const assets=require("@/lib/business-integrations/white-label/assets"),contract=require("@/lib/business-integrations/white-label/contract"),brands=require("@/lib/business-integrations/white-label/brands"),previews=require("@/lib/business-integrations/white-label/previews"),sources=require("@/lib/business-integrations/white-label/source"),contexts=require("@/lib/business-integrations/white-label/context");
const previewRoute=require("@/app/api/business-branding/previews/route"),downloadRoute=require("@/app/api/business-branding/previews/[id]/route");
fs.mkdirSync(path.join(evidence,"branded"),{recursive:true});fs.mkdirSync(path.join(evidence,"derivatives"),{recursive:true});fs.mkdirSync(path.join(evidence,"defaults"),{recursive:true});
const documents=[],sourceRows=[];let fixture;
const binary=id=>downloadRoute.GET(new Request("http://localhost/private"),{params:Promise.resolve({id})});
function streams(pdf,page){const value=page.node.Contents(),list=value instanceof PDFArray?value.asArray().map(ref=>pdf.context.lookup(ref,PDFRawStream)):[value];return list.map(raw=>assets.r31Hash(decodePDFRawStream(raw).decode()));}
async function compareOriginal(original,derivative){
 const first=await PDFDocument.load(original,{updateMetadata:false}),next=await PDFDocument.load(derivative,{updateMetadata:false});assert.equal(next.getPageCount(),first.getPageCount());assert.equal(next.getKeywords(),first.getKeywords());
 for(let i=0;i<first.getPageCount();i++){
  const a=first.getPage(i),b=next.getPage(i);assert.deepEqual(b.getSize(),a.getSize());assert.deepEqual(b.getRotation(),a.getRotation());
  const originalStreams=streams(first,a),laterStreams=streams(next,b);let cursor=0;
  for(const value of originalStreams){const index=laterStreams.indexOf(value,cursor);assert.ok(index>=cursor,"Original content stream was replaced on page "+(i+1));cursor=index+1;}
  assert.deepEqual(b.node.Annots()?.asArray().map(ref=>next.context.lookup(ref).toString())??[],a.node.Annots()?.asArray().map(ref=>first.context.lookup(ref).toString())??[],"Original TOC annotations changed");
 }
 return next.getPageCount();
}
async function originalPdf(slug,language){
 const file=path.join(evidence,"defaults",slug+"-"+language+".pdf");
 if(fs.existsSync(file))return fs.readFileSync(file);
 const prepared=await r31FictionalReport(slug,language),result=await generatePremiumReportPdf({requestId:`r31-origin-${slug}-${language}`,templateId:slug,status:"ready_for_generation",expectedInputHash:prepared.expectedInputHash,content:prepared.content,automatedInputValidated:true,customerName:prepared.customerName,reportTitle:prepared.title,language});assert.equal(result.generated,true);fs.writeFileSync(file,result.bytes);return result.bytes;
}
async function paidSource(slug,language,owner,bytes){
 const input=r31FictionalInput(slug,language),product=getManualReportCheckout(slug),id=`r31-origin-${slug}-${language}`;
 const payment=await prisma.payment.create({data:{userId:owner.id,provider:"RAZORPAY",purpose:product.purpose,status:"PAID",amount:product.amount,currency:"INR",providerPaymentId:"pay_R31"+randomUUID().replaceAll("-",""),metadata:{reportId:product.reportId,reportRequestId:id}}});
 const row=await prisma.reportRequest.create({data:{id,userId:owner.id,paymentId:payment.id,planType:"PREMIUM",paymentStatus:"PAID",status:"GENERATED",reportSlug:slug,deliveryEmail:owner.email,fullName:input.birth.name,gender:input.birth.gender,dateOfBirth:input.birth.dateOfBirth,timeOfBirth:input.birth.timeOfBirth??"00:00",birthPlace:input.birth.birthPlace??"Not used for date/name report",latitude:input.birth.latitude,longitude:input.birth.longitude,timezone:input.birth.timezone,concern:encodeAutomaticReportInput(input.question,input.extra),language,generatedPdfBytes:Uint8Array.from(bytes),generatedPdfChecksum:assets.r31Hash(bytes),generatedPdfSize:bytes.length,generatedPdfStorageDriver:"database",generatedPdfMimeType:"application/pdf",generatedAt:new Date(),deliveryStatus:"auto_email_ready"}});
 fixture.reportIds.push(id);return {row,payment,input};
}
try{
 fixture=await setup();env.B2B_WHITE_LABEL_ENABLED="true";
 const {owner,other,admin,tenantA,tenantB}=fixture;
 const a=await approvedBrand(fixture,tenantA,owner,{name:"Fictional Worldwide Example Partner Company Ltd"}),b=await approvedBrand(fixture,tenantB,other,{name:"कल्पना ज्योतिष संस्थान एवं परामर्श",colour:"#432366"});
 for(const slug of AUTO_REPORT_SLUGS)for(const language of ["en","hi","hinglish"]){
  await scenario("royal-branded-"+slug+"-"+language,async()=>{
   const selected=language==="hi"?{tenant:tenantB,user:other,...b}:{tenant:tenantA,user:owner,...a},input={kind:"SYNTHETIC",tenantId:selected.tenant.id,profileId:selected.brand.id,requestId:randomUUID(),reportSlug:slug,language};
   let result;
   if(slug==="premium-kundli"&&language==="en"){
    const results=await Promise.all([previews.createR31Preview(selected.user.id,input),previews.createR31Preview(selected.user.id,input)]);assert.equal(results.filter(row=>!row.replayed).length,1);assert.equal(results.filter(row=>row.replayed).length,1);assert.equal(results[0].preview.id,results[1].preview.id);result=results.find(row=>!row.replayed);
   }else result=await previews.createR31Preview(selected.user.id,input);
   assert.equal(result.preview.status,"PENDING_REVIEW");await rejects(()=>previews.readR31Preview(selected.user.id,result.preview.id),/review/);
   const file=await previews.readR31Preview(admin.id,result.preview.id,true),pdf=await PDFDocument.load(file.bytes,{updateMetadata:false});
   assert.ok(pdf.getTitle().startsWith(selected.brand.displayName+" | "));assert.ok(pdf.getTitle().endsWith(" | Powered by Naksharix"));assert.match(pdf.getKeywords(),/^naksharix-royal-qc-v1-[a-f0-9]{64}$/);assert.equal(file.checksum,assets.r31Hash(file.bytes));assert.equal(pdf.getPageCount(),result.preview.pageCount);assert.ok(pdf.getPageCount()>=4&&pdf.getPageCount()<=30);
   const original=await PDFDocument.load(await originalPdf(slug,language),{updateMetadata:false});assert.equal(pdf.getPageCount(),original.getPageCount(),"Branding must not change page or TOC layout");
   const prepared=await r31FictionalReport(slug,language);assert.equal(pdf.getKeywords(),verifyReportContent(prepared.content,{requestId:result.preview.id,templateId:slug,customerName:prepared.customerName,language,expectedInputHash:prepared.expectedInputHash}),"Receipt must bind the actual new preview id and unchanged calculated content");
   assert.equal(pdf.catalog.lookup(PDFName.of(ROYAL_INPUT_PDF_KEY),PDFString).decodeText(),original.catalog.lookup(PDFName.of(ROYAL_INPUT_PDF_KEY),PDFString).decodeText());assert.equal(pdf.catalog.lookup(PDFName.of(ROYAL_AS_OF_PDF_KEY),PDFString).decodeText(),original.catalog.lookup(PDFName.of(ROYAL_AS_OF_PDF_KEY),PDFString).decodeText());
   const destination=path.join(evidence,"branded",slug+"-"+language+".pdf");fs.writeFileSync(destination,file.bytes);
   documents.push({kind:"SYNTHETIC",slug,language,pages:pdf.getPageCount(),sha256:file.checksum,brandVersion:selected.brand.version,assetHash:selected.brand.assetHash,grantId:selected.grant.id,file:destination});
  });
 }
 for(const [index,slug] of AUTO_REPORT_SLUGS.entries()){
  const language=["en","hi","hinglish"][index%3],selected=language==="hi"?{tenant:tenantB,user:other,...b}:{tenant:tenantA,user:owner,...a};
  await scenario("owned-original-preserved-"+slug+"-"+language,async()=>{
   const original=await originalPdf(slug,language),source=await paidSource(slug,language,selected.user,original);
   const input={kind:"OWNED_REPORT",tenantId:selected.tenant.id,profileId:selected.brand.id,requestId:randomUUID(),sourceReportId:source.row.id,subjectPermission:true,brandingConsent:contract.R31_CONSENT};
   const result=await previews.createR31Preview(selected.user.id,input);assert.equal(result.preview.kind,"OWNED_REPORT");assert.equal(result.preview.status,"PENDING_REVIEW");assert.equal(result.preview.sourceChecksum,assets.r31Hash(original));assert.equal(result.preview.asOf.toISOString(),R31_FIXTURE_AS_OF.toISOString());assert.equal(result.preview.fixtureVersion,null);
   const file=await previews.readR31Preview(admin.id,result.preview.id,true),pages=await compareOriginal(original,file.bytes),current=await prisma.reportRequest.findUniqueOrThrow({where:{id:source.row.id}});
   assert.equal(assets.r31Hash(current.generatedPdfBytes),assets.r31Hash(original));assert.equal(current.generatedPdfChecksum,source.row.generatedPdfChecksum);assert.equal(current.generatedAt.getTime(),source.row.generatedAt.getTime());assert.equal(current.status,source.row.status);assert.equal(current.deliveryStatus,source.row.deliveryStatus);
   const stored=await prisma.r31ReportPreview.findUniqueOrThrow({where:{id:result.preview.id}});assert.equal(stored.consentVersion,contract.R31_CONSENT);assert.ok(stored.subjectPermissionAt);assert.match(stored.sourceSnapshotHash,/^[a-f0-9]{64}$/);
   await previews.reviewR31Preview(admin.id,selected.tenant.id,result.preview.id,file.checksum);assert.equal((await previews.readR31Preview(selected.user.id,result.preview.id)).checksum,file.checksum);
   const destination=path.join(evidence,"derivatives",slug+"-"+language+".pdf");fs.writeFileSync(destination,file.bytes);
   documents.push({kind:"OWNED_REPORT",slug,language,pages,sha256:file.checksum,sourceHash:source.row.generatedPdfChecksum,sourceFile:path.join(evidence,"defaults",slug+"-"+language+".pdf"),sourceAsOf:R31_FIXTURE_AS_OF.toISOString(),brandVersion:selected.brand.version,assetHash:selected.brand.assetHash,grantId:selected.grant.id,file:destination});
   sourceRows.push({...source,selected,previewId:result.preview.id,original,input});
  });
 }
 const example=sourceRows[0];
 await scenario("owned-route-consent-owner-and-client-override-rejected",async()=>{setIdentity(example.selected.user);await expectStatus(await binary(example.previewId),200);await expectStatus(await post(previewRoute.POST,{...example.input,requestId:randomUUID(),subjectPermission:false}),422);await expectStatus(await post(previewRoute.POST,{...example.input,requestId:randomUUID(),brandingConsent:"unapproved"}),422);await expectStatus(await post(previewRoute.POST,{...example.input,requestId:randomUUID(),logoUrl:"https://127.0.0.1"}),422);setIdentity(other);await expectStatus(await post(previewRoute.POST,{...example.input,requestId:randomUUID()}),403);});
 await scenario("historical-unknown-layout-and-input-provenance-refused",async()=>{
  const trusted=await sources.currentR31Source(example.selected.user.id,example.row.id);
  for(const key of [ROYAL_LAYOUT_PDF_KEY,ROYAL_INPUT_PDF_KEY,ROYAL_AS_OF_PDF_KEY]){
   const pdf=await PDFDocument.load(example.original,{updateMetadata:false});pdf.catalog.delete(PDFName.of(key));const bytes=Buffer.from(await pdf.save());
   await rejects(()=>sources.loadR31SourcePdf({...trusted,row:{...trusted.row,generatedPdfBytes:bytes,generatedPdfSize:bytes.length,generatedPdfChecksum:assets.r31Hash(bytes)}}),/provenance/);
  }
  const pdf=await PDFDocument.load(example.original,{updateMetadata:false});pdf.catalog.set(PDFName.of(ROYAL_LAYOUT_PDF_KEY),PDFString.of("unknown-layout"));const bytes=Buffer.from(await pdf.save());await rejects(()=>sources.loadR31SourcePdf({...trusted,row:{...trusted.row,generatedPdfBytes:bytes,generatedPdfSize:bytes.length,generatedPdfChecksum:assets.r31Hash(bytes)}}),/provenance/);
 });
 await scenario("preexisting-input-edit-cannot-reuse-old-pdf-receipt",async()=>{
  await prisma.reportRequest.update({where:{id:example.row.id},data:{fullName:"Edited synthetic person"}});
  try{const current=await sources.currentR31Source(example.selected.user.id,example.row.id);await rejects(()=>sources.loadR31SourcePdf(current),/provenance/);await rejects(()=>previews.readR31Preview(example.selected.user.id,example.previewId),/changed/);}finally{await prisma.reportRequest.update({where:{id:example.row.id},data:{fullName:example.row.fullName}});}
 });
 await scenario("correction-history-is-explicitly-unsupported",async()=>{
  const revision=await prisma.reportRevision.create({data:{reportRequestId:example.row.id,version:1,inputHash:"a".repeat(64),input:{synthetic:true},status:"PENDING"}});
  try{await rejects(()=>sources.currentR31Source(example.selected.user.id,example.row.id),/original Royal/);await rejects(()=>previews.readR31Preview(example.selected.user.id,example.previewId),/original Royal/);}finally{await prisma.reportRevision.delete({where:{id:revision.id}});}
 });
 await scenario("unpaid-wrong-product-and-cancelled-source-denied",async()=>{
  for(const data of [{paymentStatus:"PENDING"},{status:"CANCELLED"},{adminBypass:true}]){await prisma.reportRequest.update({where:{id:example.row.id},data});await rejects(()=>sources.currentR31Source(example.selected.user.id,example.row.id),/original Royal/);await prisma.reportRequest.update({where:{id:example.row.id},data:{paymentStatus:example.row.paymentStatus,status:example.row.status,adminBypass:false}});}
  await prisma.payment.update({where:{id:example.payment.id},data:{metadata:{reportId:"fortune-personalized",reportRequestId:example.row.id}}});try{await rejects(()=>sources.currentR31Source(example.selected.user.id,example.row.id),/original Royal/);}finally{await prisma.payment.update({where:{id:example.payment.id},data:{metadata:example.payment.metadata}});}
 });
 await scenario("revoked-approval-during-render-never-releases-file",async()=>{
  const draft=await brands.createR31Brand(owner.id,{action:"brand-draft",tenantId:tenantA.id,displayName:"Synthetic revocation race",licenceReference:"Synthetic race licence",logo:{mimeType:"image/png",base64:a.bytes.toString("base64")}});
  await brands.approveR31Brand(admin.id,{action:"brand-approve",tenantId:tenantA.id,profileId:draft.id,assetHash:draft.assetHash,licenceReference:draft.licenceReference,licenceReviewed:true,attributionConfirmed:true});
  const originalResolve=contexts.resolveApprovedRoyalBrandContext;let started,release,calls=0;const ready=new Promise(resolve=>{started=resolve;}),gate=new Promise(resolve=>{release=resolve;});
  contexts.resolveApprovedRoyalBrandContext=async context=>{const value=await originalResolve(context);if(calls++===0){started();await gate;}return value;};
  const input={kind:"SYNTHETIC",tenantId:tenantA.id,profileId:draft.id,requestId:randomUUID(),reportSlug:"numerology-lo-shu-report",language:"en"};
  try{const pending=previews.createR31Preview(owner.id,input);await ready;await brands.revokeR31Brand(owner.id,tenantA.id,draft.id);release();await rejects(()=>pending,/version/);const row=await prisma.r31ReportPreview.findUniqueOrThrow({where:{tenantId_requestId:{tenantId:tenantA.id,requestId:input.requestId}}});assert.equal(row.status,"FAILED");assert.equal(row.bytes,null);}finally{contexts.resolveApprovedRoyalBrandContext=originalResolve;}
 });
 await scenario("signed-partial-refund-withdraws-existing-derivative-access",async()=>{const id="rfnd_R31"+randomUUID().replaceAll("-","");fixture.receiptIds.push("razorpay-refund:"+id);assert.equal(await recordSignedRefundReceipt({id,payment_id:example.payment.providerPaymentId,amount:1,status:"processed"}),1);await rejects(()=>previews.readR31Preview(example.selected.user.id,example.previewId),/original Royal/);await rejects(()=>previews.createR31Preview(example.selected.user.id,{...example.input,requestId:randomUUID()}),/original Royal/);assert.equal((await prisma.reportRequest.findUniqueOrThrow({where:{id:example.row.id}})).generatedPdfChecksum,example.row.generatedPdfChecksum);});
 await scenario("private-branding-does-not-open-public-delivery-or-charge",async()=>{assert.equal(getPremiumReportPublicDeliveryStatus().deliveryEnabled,false);assert.equal(await prisma.businessUsageCall.count({where:{tenantId:{in:[tenantA.id,tenantB.id]}}}),0);assert.equal(await prisma.businessUsageMonth.count({where:{tenantId:{in:[tenantA.id,tenantB.id]}}}),0);assert.equal(await prisma.payment.count({where:{userId:{in:[owner.id,other.id]}}}),15);assert.ok((await prisma.reportRequest.findMany({where:{id:{in:fixture.reportIds}},select:{emailSentAt:true}})).every(row=>row.emailSentAt===null));});
 fs.writeFileSync(path.join(evidence,"pdf-manifest.json"),JSON.stringify({fixtureVersion:contract.R31_FIXTURE,synthetic:45,ownedOriginalDerivatives:15,documents},null,2)+"\n");
 await scenario("all-synthetic-test-records-delete-cleanly",async()=>{await fixture.cleanup();fixture=null;});
 receipt("r31-pdfs",{syntheticReports:45,ownedOriginalDerivatives:15,totalDocuments:documents.length,totalPages:documents.reduce((sum,row)=>sum+row.pages,0),originalContentStreamsPreserved:true,originalTocLinksPreserved:true,originalSourceBytesUnchanged:true,sourceLayoutRequired:true,inputAndAsOfProvenanceRequired:true,mailCalls:0,providerWrites:0});
}finally{if(fixture)await fixture.cleanup();await prisma.$disconnect();}
