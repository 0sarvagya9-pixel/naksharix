// Compare the upstream public package with the exact local application renderer.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {inflateSync} from "node:zlib";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url),fontkit=require("@pdf-lib/fontkit");
globalThis.regeneratorRuntime??=require("@babel/runtime/regenerator");
const hb=await import(process.env.SHAPER_PACKAGE?pathToFileURL(process.env.SHAPER_PACKAGE).href:pathToFileURL(process.cwd()+"/vendor/harfbuzzjs-1.6.4/dist/index.mjs").href);
function sfnt(woff){
 assert.equal(woff.toString("ascii",0,4),"wOFF");
 assert.equal(woff.readUInt32BE(8),woff.length);
 const count=woff.readUInt16BE(12),length=woff.readUInt32BE(16);
 assert.ok(count>0&&count<128&&length>0&&length<8388608&&44+count*20<=woff.length);
 const dest=Buffer.alloc(length),pow=2**Math.floor(Math.log2(count));let offset=12+count*16;
 woff.copy(dest,0,4,8);dest.writeUInt16BE(count,4);dest.writeUInt16BE(pow*16,6);dest.writeUInt16BE(Math.log2(pow),8);dest.writeUInt16BE(count*16-pow*16,10);
 const used=new Set();
 for(let i=0;i<count;i++){
  const pos=44+i*20,tag=woff.toString("ascii",pos,pos+4),start=woff.readUInt32BE(pos+4),clen=woff.readUInt32BE(pos+8),len=woff.readUInt32BE(pos+12);
  assert.ok(!used.has(tag)&&clen>0&&clen<=len&&start>=44+count*20&&start+clen<=woff.length&&offset+len<=dest.length);
  used.add(tag);
  const input=woff.subarray(start,start+clen),data=clen===len?input:inflateSync(input,{maxOutputLength:len});
  assert.equal(data.length,len);data.copy(dest,offset);
  const table=12+i*16;woff.copy(dest,table,pos,pos+4);woff.copy(dest,table+4,pos+16,pos+20);
  dest.writeUInt32BE(offset,table+8);dest.writeUInt32BE(len,table+12);
  offset+=(len+3)&~3;
 }
 assert.equal(offset,length);
 return dest;
}
const synthetic=["සිංහල","උපන්දිනය","කේ","කෝ","මේ","ක්ෂේත්‍ර","අශ්ටකෝට්","පේළියේ","රෝගියාගේ","ප්‍රතිඵල","නක්ෂත්‍ර"];
let good=0,reproduced=0;const rows=[];
for(const weight of ["Regular","Bold"]){
 const bytes=readFileSync("assets/report-fonts/NotoSansSinhala-"+weight+".woff"),legacy=fontkit.create(bytes),raw=sfnt(bytes);
 assert.equal(legacy.unitsPerEm,1000);
 const blob=new hb.Blob(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)),face=new hb.Face(blob),font=new hb.Font(face);
 font.setScale(1000,1000);
 for(const text of synthetic){
  const b=new hb.Buffer();b.addText(text);b.guessSegmentProperties();hb.shape(font,b);
  const infos=b.getGlyphInfos(),positions=b.getGlyphPositions();
  assert.equal(infos.length,positions.length);assert.ok(infos.length);
  const glyphs=infos.map((g,i)=>{
   assert.ok(Number.isInteger(g.codepoint)&&g.codepoint>0&&g.codepoint<legacy.numGlyphs);
   const p=positions[i];assert.ok([p.xAdvance,p.yAdvance,p.xOffset,p.yOffset].every(Number.isFinite));
   const shape=legacy.getGlyph(g.codepoint);
   assert.equal(shape.id,g.codepoint);
   return [g.codepoint,p.xAdvance,p.yAdvance,p.xOffset,p.yOffset];
  });
  assert.ok(glyphs.reduce((n,g)=>n+g[1],0)>0);
  try{legacy.layout(text)}catch{reproduced++}
  rows.push({weight,text,glyphs,sourceFontSha256:createHash("sha256").update(bytes).digest("hex")});good++;
 }
}
assert.equal(good,22);assert.ok(reproduced>0);
console.log("S220_WASM_CANDIDATE_PASS "+JSON.stringify({checks:good,baselineExceptionsReproduced:reproduced,rows,frozenDependencyManifestChanged:false,productionRelease:false}));

 // Compare the application adapter, not only the dependency, and exercise
 // the real document-local subset renderer and PDF Unicode readback.
 const {default:Module}=await import("node:module"),{default:path}=await import("node:path");
 const ts=require("typescript"),originalLoad=Module._load,originalResolve=Module._resolveFilename;
 Module._load=function(name,...args){if(name==="server-only")return {};return originalLoad.call(this,name,...args)};
 Module._resolveFilename=function(name,...args){return originalResolve.call(this,name.startsWith("@/")?path.join(process.cwd(),name.slice(2)):name,...args)};
 require.extensions[".ts"]=function(mod,file){mod._compile(ts.transpileModule(readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file)};
 const {createSinhalaShaping}=require("../lib/pdf/sinhala-shaping.ts"),{createMultiscriptText}=require("../lib/pdf/multiscript-text.ts");
 const {PDFDocument,rgb}=require("pdf-lib"),apply=await createSinhalaShaping();let adapter=0;
 for(const weight of ["Regular","Bold"]){
   const bytes=readFileSync("assets/report-fonts/NotoSansSinhala-"+weight+".woff"),face=apply(fontkit.create(bytes),bytes);
   for(const row of rows.filter(r=>r.weight===weight)){
     const run=face.layout(row.text);
     assert.deepEqual(run.glyphs.map((g,i)=>[g.id,run.positions[i].xAdvance,run.positions[i].yAdvance,run.positions[i].xOffset,run.positions[i].yOffset]),row.glyphs);
     adapter++;
   }
 }
 const pdf=await PDFDocument.create(),ink=await createMultiscriptText(pdf,synthetic,"si"),page=pdf.addPage([595,842]);let y=800,drawn=0;
 for(const word of synthetic)for(const kind of ["body","bold","title"]){
   assert.ok(ink.measure(word,12,kind)>0);ink.draw(page,word,35,y,12,kind,rgb(0,0,0));y-=22;drawn++;
 }
 const pdfBytes=await pdf.save(),reopened=await PDFDocument.load(pdfBytes);assert.equal(reopened.getPageCount(),1);
 const {writeFileSync,mkdtempSync,rmSync}=await import("node:fs"),{tmpdir}=await import("node:os"),{execFileSync}=await import("node:child_process");
 const temp=mkdtempSync(path.join(tmpdir(),"sinhala-qa-"));try{
   const file=path.join(temp,"test.pdf");writeFileSync(file,pdfBytes);
   const extracted=execFileSync("pdftotext",["-enc","UTF-8",file,"-"],{encoding:"utf8"}).normalize("NFC");
   assert.ok(!extracted.includes("\ufffd"));for(const word of synthetic)assert.ok(extracted.includes(word.normalize("NFC")),word);
 }finally{rmSync(temp,{recursive:true,force:true});}
 assert.equal(adapter,22);assert.equal(drawn,33);
 console.log("S220_APPLICATION_SINHALA_PASS "+JSON.stringify({adapter,drawn,unicodeReadback:true,productionRelease:false}));
