// Verify the exact four shipped CJK assets, unchanged shaping and real PDF output.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {inflateSync} from "node:zlib";
import {tmpdir} from "node:os";
import {execFileSync} from "node:child_process";
import Module,{createRequire} from "node:module";
import path from "node:path";
const require=createRequire(import.meta.url),ts=require("typescript"),fontkit=require("@pdf-lib/fontkit");
globalThis.regeneratorRuntime??=require("@babel/runtime/regenerator");
const originalLoad=Module._load,originalResolve=Module._resolveFilename;
Module._load=function(name,...args){if(name==="server-only")return {};return originalLoad.call(this,name,...args)};
Module._resolveFilename=function(name,...args){return originalResolve.call(this,name.startsWith("@/")?path.join(process.cwd(),name.slice(2)):name,...args)};
require.extensions[".ts"]=(mod,file)=>mod._compile(ts.transpileModule(readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);
const {decodePinnedCjkFace}=require("../lib/pdf/cjk-sfnt.ts");
const {createMultiscriptText}=require("../lib/pdf/multiscript-text.ts"),{PDFDocument,rgb}=require("pdf-lib");
const specimens=[
  {name:"NaksharixCJKText-Regular",locale:"ja",text:"星の暦、誕生と月。"},
  {name:"NaksharixCJKTextKR-Regular",locale:"ko",text:"운명(運命)"},
  {name:"NaksharixCJKTextSC-Regular",locale:"zh-Hans",text:"天人合一与出生日期"},
  {name:"NaksharixCJKTextTC-Regular",locale:"zh-Hant",text:"天人合一與出生日期"}
];
function oldTables(woff){const result=new Map();for(let i=0;i<woff.readUInt16BE(12);i++){const p=44+20*i,tag=woff.toString("ascii",p,p+4),start=woff.readUInt32BE(p+4),clen=woff.readUInt32BE(p+8),len=woff.readUInt32BE(p+12);result.set(tag,clen===len?Buffer.from(woff.subarray(start,start+len)):inflateSync(woff.subarray(start,start+clen)));}return result;}
function sfntTables(raw){const result=new Map();for(let i=0;i<raw.readUInt16BE(4);i++){const p=12+16*i,start=raw.readUInt32BE(p+8),len=raw.readUInt32BE(p+12);result.set(raw.toString("ascii",p,p+4),Buffer.from(raw.subarray(start,start+len)));}return result;}
const sig=r=>({width:r.advanceWidth,height:r.advanceHeight,glyphs:r.glyphs.map((g,i)=>({id:g.id,codePoints:g.codePoints,advance:g.advanceWidth,position:{...r.positions[i]},path:g.path.toSVG(),box:[g.bbox.minX,g.bbox.minY,g.bbox.maxX,g.bbox.maxY]}))});
const dir=mkdtempSync(path.join(tmpdir(),"cjk-sfnt-qa-"));let glyphs=0,tables=0,rendered=0;const timings=[];
try{
 for(const {name,locale,text} of specimens){
   const bytes=readFileSync("assets/report-fonts/"+name+".woff"),legacy=fontkit.create(bytes),raw=decodePinnedCjkFace(name,bytes);assert.ok(raw);
   const a=oldTables(bytes),b=sfntTables(raw);assert.equal(a.size,10);assert.deepEqual([...a.keys()],[...b.keys()]);
   for(const [tag,original] of a){const reconstructed=b.get(tag);if(tag==="head"){original.writeUInt32BE(0,8);reconstructed.writeUInt32BE(0,8);}assert.deepEqual(reconstructed,original,name+":"+tag);tables++;}
   const fast=fontkit.create(raw);assert.equal(legacy.postscriptName,fast.postscriptName);assert.equal(legacy.unitsPerEm,fast.unitsPerEm);assert.equal(legacy.numGlyphs,fast.numGlyphs);assert.deepEqual(legacy.characterSet,fast.characterSet);
   // Variant subsets may not contain every synthetic character. Select only
   // covered characters, then use the full string in the actual renderer to
   // exercise the existing regional fallback.
   const chars=new Set(legacy.characterSet),word=Array.from(text).filter(c=>chars.has(c.codePointAt(0))).join("");assert.ok(word.length>0);
   const t0=performance.now(),oldRun=legacy.layout(word),oldSig=sig(oldRun),oldMs=performance.now()-t0;
   const t1=performance.now(),newRun=fast.layout(word),newSig=sig(newRun),newMs=performance.now()-t1;
   assert.deepEqual(newSig,oldSig,name+" glyph/position/path parity");glyphs+=oldRun.glyphs.length;timings.push({name,oldMs:Math.round(oldMs),newMs:Math.round(newMs)});
   const bad=Buffer.from(bytes);bad[bad.length-1]^=1;assert.throws(()=>decodePinnedCjkFace(name,bad),/REPORT_CUSTOMER_SCRIPT_REVIEW_REQUIRED/);assert.throws(()=>decodePinnedCjkFace("NaksharixCJKText-Unknown",bytes),/REPORT_CUSTOMER_SCRIPT_REVIEW_REQUIRED/);
   const doc=await PDFDocument.create(),ink=await createMultiscriptText(doc,[text],locale),page=doc.addPage([595,842]);let y=790;
   for(const kind of ["body","bold","title"]){const w=ink.measure(text,12,kind);assert.ok(Number.isFinite(w)&&w>0);const lines=ink.wrap(text,500,12,kind);assert.deepEqual(lines,[text]);ink.draw(page,text,40,y,12,kind,rgb(0,0,0));y-=24;rendered++;}
   const pdf=await doc.save(),saved=path.join(dir,locale+".pdf");writeFileSync(saved,pdf);assert.equal((await PDFDocument.load(pdf)).getPageCount(),1);
   const extracted=execFileSync("pdftotext",["-enc","UTF-8",saved,"-"],{encoding:"utf8"}).normalize("NFC");assert.ok(!extracted.includes("\ufffd"));assert.ok(extracted.replace(/\s/gu,"").includes(text.replace(/\s/gu,"")),locale+" Unicode readback");
 }
 assert.equal(decodePinnedCjkFace("NotoSans-Regular",new Uint8Array()),undefined);
 assert.equal(tables,40);assert.equal(rendered,12);console.log("S220_CJK_SFNT_PASS "+JSON.stringify({fonts:4,tables,glyphs,rendered,timings,unicodeReadback:true,productionRelease:false}));
}finally{rmSync(dir,{recursive:true,force:true});}
