import assert from "node:assert/strict";
import { PDFDocument, PDFName } from "pdf-lib";
import { buildReportBinding, reportQualityInputHash, verifyReportContent, verifyRoyalPdf } from "../lib/reports/report-quality.ts";

const input = { slug: "career-report", language: "en", birth: { name: "Fictional A", dateOfBirth: "1990-01-01" }, extra: {}, question: "" };
const now = new Date("2026-11-26T12:00:00Z");
const keys = ["birth", "editorial-insights", "editorial-depth", "your-question", "trust", "career-houses", "career-planets", "career-dasha", "career-plan"];
const sections = keys.map((key, i) => ({ key, title: key, data: i ? { topic: key } : { ...input.birth, generatedOn: "2026-11-26" }, limitations: [], status: "available_unverified" }));
const binding = buildReportBinding(input, sections, now, "fixture-method-v1");
const content = { sections, metadata: { binding } };
const request = { requestId: "fictional-1", templateId: input.slug, customerName: input.birth.name, language: "en", expectedInputHash: reportQualityInputHash(input) };
const receipt = verifyReportContent(content, request);
assert.equal(reportQualityInputHash({ ...input, birth: { dateOfBirth: "1990-01-01", name: "Fictional A" } }), request.expectedInputHash);
assert.notEqual(verifyReportContent(content, { ...request, requestId: "fictional-2" }), receipt);
for (const [patch, reason] of [
  [{ expectedInputHash: reportQualityInputHash({ ...input, question: "Different" }) }, "INPUT_MISMATCH"],
  [{ customerName: "Fictional B" }, "CUSTOMER_MISMATCH"],
  [{ language: "hi" }, "PRODUCT_LANGUAGE_MISMATCH"],
  [{ templateId: "wealth-report" }, "PRODUCT_LANGUAGE_MISMATCH"],
  [{ requestId: "" }, "MISSING_BINDING"]
]) assert.throws(() => verifyReportContent(content, { ...request, ...patch }), new RegExp(reason));
assert.throws(() => verifyReportContent({ sections, metadata: {} }, request), /MISSING_BINDING/);
assert.throws(() => verifyReportContent({ ...content, sections: [...sections, sections[0]] }, request), /DUPLICATE_SECTION/);
assert.throws(() => verifyReportContent({ ...content, sections: sections.slice(0,-1) }, request), /SECTION_career-plan/);
assert.throws(() => verifyReportContent({ ...content, sections: sections.map(s => s.key === "career-plan" ? {...s, data:"Modified"} : s) }, request), /CONTENT_CHANGED/);
assert.throws(() => verifyReportContent({ ...content, sections: sections.map(s => s.key === "birth" ? {...s, data:{...s.data,generatedOn:"2020-01-01"}} : s) }, request), /CALCULATION_DATE/);

for (const empty of ["  ", {}, [], {nested:[null, "", {}]}]) {
  const changed = sections.map(s => s.key === "editorial-depth" ? {...s, data:empty} : s);
  const rebound = {sections:changed, metadata:{binding:buildReportBinding(input,changed,now,"fixture-method-v1")}};
  assert.throws(() => verifyReportContent(rebound,request), /SECTION_editorial-depth/);
}
for (const value of [0,false]) {
  const changed = sections.map(s => s.key === "career-plan" ? {...s,data:{value,optional:null}} : s);
  const rebound = {sections:changed, metadata:{binding:buildReportBinding(input,changed,now,"fixture-method-v1")}};
  assert.ok(verifyReportContent(rebound,request));
}
assert.throws(() => verifyReportContent({...content,metadata:{binding:{...binding,calculationMethod:" "}}},request), /CALCULATION_METHOD/);
async function fixture(mode="good") {
  const pdf=await PDFDocument.create();
  for(let i=0;i<(mode==="truncated"?1:4);i++) pdf.addPage([595.28,841.89]).drawText("Synthetic page "+(i+1));
  pdf.setKeywords([receipt]); pdf.setTitle("Fictional title");
  if(mode==="truncated"||mode==="no-contents")return pdf;
  for(let i=0;i<2;i++){
    const target=mode==="bad-target"&&i===1?0:mode==="wrong-first"&&i===0?3:2+i;
    const top=mode==="bad-order"&&i===1?740:740-i*30;
    const annotation=pdf.context.obj({Type:"Annot",Subtype:"Link",Rect:[44,top-20,550,top],Border:[0,0,0],
      Dest:[pdf.getPage(target).ref,"XYZ",0,760,0]});
    if(mode==="external-action"&&i===1)annotation.set(PDFName.of("A"),pdf.context.obj({S:"URI",URI:"https://example.invalid"}));
    pdf.getPage(1).node.addAnnot(pdf.context.register(annotation));
  }
  return pdf;
}
const layout={pages:4,contentsLinks:2};
const pdf=await fixture(), bytes=await pdf.save();
await verifyRoyalPdf(bytes,receipt,"Fictional title",layout);
await assert.rejects(verifyRoyalPdf(bytes,"another-receipt","Fictional title"),/PDF_BINDING/);
await assert.rejects(verifyRoyalPdf(bytes,receipt,"Other title"),/PDF_BINDING/);
await assert.rejects(verifyRoyalPdf(new Uint8Array([1,2,3]),receipt,"Fictional title"),/PDF_UNREADABLE/);
await assert.rejects(verifyRoyalPdf(bytes,receipt,"Fictional title",{...layout,pages:5}),/PDF_PAGE_STRUCTURE/);
await assert.rejects(verifyRoyalPdf(bytes,receipt,"Fictional title",{...layout,contentsLinks:3}),/PDF_CONTENTS/);
for(const mode of ["truncated","no-contents","bad-target","wrong-first","bad-order","external-action"]){
  const malformed=await fixture(mode);
  await assert.rejects(verifyRoyalPdf(await malformed.save(),receipt,"Fictional title"),mode==="truncated"?/PDF_PAGE_STRUCTURE/:/PDF_CONTENTS/);
}
pdf.addPage([300,400]);
await assert.rejects(verifyRoyalPdf(await pdf.save(),receipt,"Fictional title"),/PDF_PAGE_STRUCTURE/);
console.log("PASS: request/content binding, empty chapter rejection, legitimate zero/false preservation and serialized PDF navigation/structure mutations.");
