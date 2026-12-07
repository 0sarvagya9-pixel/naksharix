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
require.extensions[".ts"]=function(mod,file){mod._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file)};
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
