import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {createRequire} from "node:module";
import Module from "node:module";
import path from "node:path";
import {inScopeLanguageRegistry} from "../lib/global-languages.mjs";
const require=createRequire(import.meta.url),ts=require("typescript");
const original=Module._resolveFilename,load=Module._load;
Module._resolveFilename=function(name,...args){return original.call(this,name.startsWith("@/")?path.resolve(name.slice(2)):name,...args);};
Module._load=function(name,...args){return name==="server-only"?{}:load.call(this,name,...args);};
require.extensions[".ts"]=(mod,file)=>mod._compile(ts.transpileModule(readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);
const {PDFDocument,rgb}=require("pdf-lib");
const {createMultiscriptText}=require("@/lib/pdf/multiscript-text");
const out=process.env.REGISTRY_PDF_QA_OUT||"artifacts/stage2-registry-pdf";
mkdirSync(out,{recursive:true});
assert.equal(inScopeLanguageRegistry.length,140);
assert.equal(new Set(inScopeLanguageRegistry.map(r=>r.code)).size,140);
const result=[];
for(const row of inScopeLanguageRegistry){
  let step="locale";
  try{
    const locale=row.code==="hinglish"?"hi-Latn-IN":row.code;
    const number=new Intl.NumberFormat(locale,{minimumFractionDigits:2,maximumFractionDigits:2}).format(12345.67);
    const native=row.nativeName;
    assert.ok(typeof native==="string"&&native.trim()&&!native.includes("\uFFFD"));
    const samples=[native,native+" (2026-12-07 09:45)",number+" 23.45°",native+" "+number+" 2026-12-07"];
    const pdf=await PDFDocument.create();
    pdf.setLanguage(locale);
    step="font-load";
    const ink=await createMultiscriptText(pdf,samples,locale);
    const page=pdf.addPage([480,640]);
    step="measure-wrap-draw";
    let y=600,draws=0;
    for(const kind of ["body","bold","title"]){
      const size=kind==="title"?19:15;
      for(const sample of samples){
        assert.ok(Number.isFinite(ink.measure(sample,size,kind))&&ink.measure(sample,size,kind)>0);
        for(const line of ink.wrap(sample,420,size,kind)){
          assert.ok(ink.measure(line,size,kind)<=420.001);
          assert.ok(y>30);
          ink.draw(page,line,row.direction==="rtl"?450-ink.measure(line,size,kind):30,y,size,kind,rgb(0,0,0));
          y-=26;draws++;
        }
      }
    }
    step="serialize-reopen";
    const bytes=await pdf.save();
    const reopened=await PDFDocument.load(bytes);
    assert.equal(reopened.getPageCount(),1);
    const textPage=reopened.getPages()[0];
    assert.ok(textPage.node.Contents());
    writeFileSync(path.join(out,row.code+".pdf"),bytes);
    result.push({code:row.code,direction:row.direction,status:"PASS",draws,bytes:bytes.length,numberLocale:new Intl.NumberFormat(locale).resolvedOptions().locale});
  }catch(e){
    result.push({code:row.code,direction:row.direction,status:"FAIL",step,error:String(e?.message||e).slice(0,500)});
  }
}
const failed=result.filter(r=>r.status==="FAIL");
const receipt={scope:"Public registry native names and synthetic numeric mixed-direction samples, actual PDF renderer, body/bold/title, width and serialize/reopen only",sourceCommit:process.env.GITHUB_SHA||null,total:result.length,passed:result.length-failed.length,failed:failed.length,semanticApproval:false,physicalPrintApproval:false,releaseAuthorized:false,results:result};
writeFileSync(path.join(out,"receipt.json"),JSON.stringify(receipt,null,2)+"\n");
console.log("STAGE2_REGISTRY_PDF_RECEIPT "+JSON.stringify(receipt));
assert.equal(failed.length,0,JSON.stringify(failed));
