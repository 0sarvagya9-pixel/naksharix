// Regression for common-script CJK punctuation and symbols. Uses the actual
// tracked font renderer, not a mocked coverage table. Synthetic inputs only.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module, {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const root=process.cwd(), ts=require("typescript");
const originalLoad=Module._load, originalResolve=Module._resolveFilename;
Module._load=function(name,...args){if(name==="server-only")return {};return originalLoad.call(this,name,...args)};
Module._resolveFilename=function(name,...args){return originalResolve.call(this,name.startsWith("@/")?path.join(root,name.slice(2)):name,...args)};
require.extensions[".ts"]=function(mod,file){let source=fs.readFileSync(file,"utf8");if(file===path.join(root,"lib/pdf/multiscript-text.ts"))source+="\nexport {reportFontkit};";mod._compile(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file)};
const {PDFDocument,PDFRawStream,decodePDFRawStream,rgb}=require("pdf-lib");
const {createMultiscriptText}=require(path.join(root,"lib/pdf/multiscript-text.ts"));
const groups=[
 ["zh-Hans",["\uff0c","\uff1a","\uff1b","\uff08","\uff09","\uff1f"]],
 ["zh-Hant",["\uff0c","\uff1a","\uff1b","\uff08","\uff09","\uff1f"]],
 ["ja",["\uff0c","\uff1a","\uff1b","\uff08","\uff09","\uff21","\uff3a","\uff25","\uff29","\uff2f","\uff35","\uff11","\uff12","\uff13"]],
 ["ka",["\u2191"]]
];
let passed=0,styles=0;
for(const [locale,chars] of groups){
 const sample="PDF "+chars.join(" ")+" 2026";
 const pdf=await PDFDocument.create();
 const renderer=await createMultiscriptText(pdf,[sample],locale);
 const page=pdf.addPage([595.28,841.89]);
 let y=780;
 for(const kind of ["body","bold","title"]){
   for(const line of renderer.wrap(sample,507,12,kind)){
     const width=renderer.measure(line,12,kind);
     assert.ok(Number.isFinite(width)&&width>0&&width<=507.0001);
     renderer.draw(page,line,44,y,12,kind,rgb(0,0,0));
     y-=24;
   }
   styles++;
 }
 const bytes=await pdf.save();
 const loaded=await PDFDocument.load(bytes,{updateMetadata:false});
 assert.equal(loaded.getPageCount(),1);
 assert.ok(loaded.getPages()[0].node.Contents());
 const maps=loaded.context.enumerateIndirectObjects().flatMap(([,obj])=>{
   if(!(obj instanceof PDFRawStream))return [];
   try{const s=Buffer.from(decodePDFRawStream(obj).decode()).toString("ascii");return s.includes("/CMapName /NaksharixText def")?[s.toLowerCase()]:[]}catch{return []}
 });
 assert.ok(maps.length>0,"Missing shaped Unicode map");
 for(const ch of chars){
   const hex=Buffer.from(ch,"utf16le").swap16().toString("hex");
   assert.ok(maps.some(m=>m.includes("<"+hex+">")),"Missing original Unicode glyph "+hex+" "+locale);
 }
 passed++;
}
const invalid="\u0e8d\u17c9\u17bc";
const invalidPdf=await PDFDocument.create();
const invalidRenderer=await createMultiscriptText(invalidPdf,[invalid],"lo");
assert.throws(()=>invalidRenderer.measure(invalid,12),/REPORT_CUSTOMER_SCRIPT_REVIEW_REQUIRED/);
console.log("PDF_COMMON_SCRIPT_FONT_FALLBACK_PASS "+JSON.stringify({locales:passed,styles,mixedScriptHeld:true,productionRelease:false,nativeApproval:false}));

// Actual GPOS regression, synthetic words only. The 10 frozen reference
// vectors were independently generated with HarfBuzz 10.2.0, fontTools
// WOFF->SFNT lossless conversion, same font bytes and 1000-unit scale.
// Each tuple = glyph ID, xAdvance, yAdvance, xOffset, yOffset.
// OpenType permits nullable base/ligature/mark2 anchors. Invalid mark
// anchors and all unrelated errors remain fail-closed.
const odiaWords=[
  [0xb2c,0xb4d,0xb2f,0xb3c,0xb15,0xb4d,0xb24,0xb3f],
  [0xb38,0xb02,0xb16,0xb4d,0xb2f,0xb3c,0xb3e],
  [0xb2a,0xb4d,0xb30,0xb24,0xb4d,0xb2f,0xb3c,0xb28,0xb4d,0xb24,0xb30],
  [0xb28,0xb2e,0xb38,0xb4d,0xb15,0xb3e,0xb30],
  [0xb13,0xb21,0xb3c,0xb3f,0xb06]
].map(points=>String.fromCodePoint(...points).normalize("NFC"));
const hbReference={
 Regular:{
  sha:"0fda8aa91649ec3b977785af20a97e98f8359c09b7b3a8a72f7aeee892aaed78",
  rows:[
   [[165,677,0,0,0],[205,0,0,-470,-1],[57,0,0,0,0],[253,820,0,0,0],[61,0,0,-792,0]],
   [[52,694,0,0,0],[6,304,0,0,0],[144,698,0,0,0],[205,0,0,-337,-1],[57,0,0,0,0],[59,201,0,0,0]],
   [[40,741,0,0,0],[206,0,0,-508,0],[158,691,0,0,0],[205,0,0,-445,-1],[57,0,0,0,0],[318,671,0,0,0],[46,749,0,0,0]],
   [[39,712,0,0,0],[44,741,0,0,0],[369,748,0,0,0],[59,201,0,0,0],[46,749,0,0,0]],
   [[18,700,0,0,0],[80,734,0,0,0],[60,0,0,-670,0],[9,894,0,0,0]]
  ]},
 Bold:{
  sha:"68ffc599f333065dfcc059d253d325642e962a6ff484a1f0ab9e9f9e4364667d",
  rows:[
   [[165,729,0,0,0],[205,0,0,-492,0],[57,0,0,0,0],[253,886,0,0,0],[61,0,0,-868,0]],
   [[52,737,0,0,0],[6,329,0,0,0],[144,746,0,0,0],[205,0,0,-353,0],[57,0,0,0,0],[59,242,0,0,0]],
   [[40,779,0,0,0],[206,0,0,-540,0],[158,737,0,0,0],[205,0,0,-468,0],[57,0,0,0,0],[318,731,0,0,0],[46,799,0,0,0]],
   [[39,764,0,0,0],[44,779,0,0,0],[369,788,0,0,0],[59,242,0,0,0],[46,799,0,0,0]],
   [[18,766,0,0,0],[80,771,0,0,0],[60,0,0,-687,0],[9,1006,0,0,0]]
  ]}
};
const {createHash}=await import("node:crypto");
const {reportFontkit}=require(path.join(root,"lib/pdf/multiscript-text.ts"));
let shapingChecks=0;
for(const [weight,reference] of Object.entries(hbReference)){
 const bytes=fs.readFileSync(path.join(root,"assets/report-fonts/NotoSansOriya-"+weight+".woff"));
 assert.equal(createHash("sha256").update(bytes).digest("hex"),reference.sha);
 const face=reportFontkit.create(bytes);assert.equal(face.unitsPerEm,1000);
 for(let i=0;i<odiaWords.length;i++){
   const actual=face.layout(odiaWords[i]);
   assert.deepEqual(actual.glyphs.map((g,j)=>[g.id,actual.positions[j].xAdvance,actual.positions[j].yAdvance,actual.positions[j].xOffset,actual.positions[j].yOffset]),reference.rows[i],weight+" "+i);
   shapingChecks++;
 }
}
const odiaSample=odiaWords.join(" ");
const odiaPdf=await PDFDocument.create();
const odiaRenderer=await createMultiscriptText(odiaPdf,[odiaSample],"or");
const odiaPage=odiaPdf.addPage([595.28,841.89]);let odiaY=750;
for(const kind of ["body","bold","title"]){
 for(const line of odiaRenderer.wrap(odiaSample,507,12,kind)){
   const width=odiaRenderer.measure(line,12,kind);assert.ok(Number.isFinite(width)&&width>0&&width<=507.0001);
   odiaRenderer.draw(odiaPage,line,44,odiaY,12,kind,rgb(0,0,0));odiaY-=24;
 }
}
const odiaBytes=await odiaPdf.save();
const odiaLoaded=await PDFDocument.load(odiaBytes,{updateMetadata:false});
assert.equal(odiaLoaded.getPageCount(),1);assert.ok(odiaLoaded.getPages()[0].node.Contents());
console.log("PDF_ODIA_NULLABLE_GPOS_ANCHOR_PASS "+JSON.stringify({independentHarfBuzzChecks:shapingChecks,renderedStyles:3,syntheticOnly:true,nativeApproval:false,productionRelease:false}));

 // Synthetic code-point vectors, HarfBuzz 10.2.0 reference, same pinned
 // WOFF faces converted losslessly to SFNT at 1000 units per em.
const meeteiWords=[
 [0xabc3,0xabed],
 [0xabc3,0xabed,0xabc2],
 [0xabc3,0xabed,0xabc2,0xabe4]
].map(points=>String.fromCodePoint(...points));
const meeteiReference={
 Regular:{
  sha:"c4c819c340856fa238abe8ed0c616a2dbad4fe6c88bbddfc2041da3da1a1db1e",
  rows:[
   [[35,751,0,0,0],[89,0,0,-751,0],[77,0,0,0,0]],
   [[35,751,0,0,0],[89,0,0,-751,0],[77,0,0,0,0],[34,646,0,0,0],[90,0,0,0,0]],
   [[35,751,0,0,0],[89,0,0,-751,0],[77,0,0,0,0],[34,646,0,0,0],[90,0,0,0,0],[68,368,0,0,0]]
  ]},
 Bold:{
  sha:"e248eea88fb9d3f41cc9b13e8ea988ce243f38fdbe68c50112072677fd8e7be0",
  rows:[
   [[35,797,0,0,0],[89,0,0,-797,0],[77,0,0,0,0]],
   [[35,797,0,0,0],[89,0,0,-797,0],[77,0,0,0,0],[34,673,0,0,0],[90,0,0,0,0]],
   [[35,797,0,0,0],[89,0,0,-797,0],[77,0,0,0,0],[34,673,0,0,0],[90,0,0,0,0],[68,417,0,0,0]]
  ]}
};
let meeteiChecks=0;
for(const [weight,reference] of Object.entries(meeteiReference)){
 const bytes=fs.readFileSync(path.join(root,"assets/report-fonts/NotoSansMeeteiMayek-"+weight+".woff"));
 assert.equal(createHash("sha256").update(bytes).digest("hex"),reference.sha);
 const face=reportFontkit.create(bytes);assert.equal(face.unitsPerEm,1000);
 for(let i=0;i<meeteiWords.length;i++){
   const actual=face.layout(meeteiWords[i]);
   assert.deepEqual(actual.glyphs.map((g,j)=>[g.id,actual.positions[j].xAdvance,actual.positions[j].yAdvance,actual.positions[j].xOffset,actual.positions[j].yOffset]),reference.rows[i],weight+" "+i);
   meeteiChecks++;
 }
 // Raw traversal must terminate on the former OOM trigger, but the
 // malformed cluster remains inadmissible as customer report text.
 const orphan=face.layout("\uabed");assert.ok(orphan.glyphs.length>0&&orphan.glyphs.length<16);
 assert.ok(orphan.positions.every(p=>Number.isFinite(p.xAdvance)&&Number.isFinite(p.yAdvance)&&Number.isFinite(p.xOffset)&&Number.isFinite(p.yOffset)));
}
const meeteiSample=meeteiWords.join(" ");
const orphanSamples=["\uabed","\uabed\uabc3",".\uabed","A\uabed",meeteiSample+" \uabed"];
const meeteiPdf=await PDFDocument.create();
const meeteiRenderer=await createMultiscriptText(meeteiPdf,[meeteiSample,...orphanSamples],"mni");
const meeteiPage=meeteiPdf.addPage([595.28,841.89]);let meeteiY=750;
for(const kind of ["body","bold","title"]){
 for(const line of meeteiRenderer.wrap(meeteiSample,507,12,kind)){
   const width=meeteiRenderer.measure(line,12,kind);assert.ok(Number.isFinite(width)&&width>0&&width<=507.0001);
   meeteiRenderer.draw(meeteiPage,line,44,meeteiY,12,kind,rgb(0,0,0));meeteiY-=24;
 }
 for(const bad of orphanSamples){
   assert.throws(()=>meeteiRenderer.measure(bad,12,kind),/REPORT_CUSTOMER_SCRIPT_REVIEW_REQUIRED/);
   assert.throws(()=>meeteiRenderer.wrap(bad,507,12,kind),/REPORT_CUSTOMER_SCRIPT_REVIEW_REQUIRED/);
 }
}
const meeteiBytes=await meeteiPdf.save();
const meeteiLoaded=await PDFDocument.load(meeteiBytes,{updateMetadata:false});
assert.equal(meeteiLoaded.getPageCount(),1);assert.ok(meeteiLoaded.getPages()[0].node.Contents());
console.log("PDF_MEETEI_MULTIPLE_SUBSTITUTION_PASS "+JSON.stringify({independentHarfBuzzChecks:meeteiChecks,boundedRawOrphanLayout:true,orphanRejectionChecks:orphanSamples.length*6,renderedStyles:3,syntheticOnly:true,nativeApproval:false,productionRelease:false}));
