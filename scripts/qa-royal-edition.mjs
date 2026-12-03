import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import os from "node:os";
import path from "node:path";
import {collectRoyalSources} from "./royal-editions/source.mjs";
import {inspectEdition,loadEdition,reconcileEdition} from "./royal-editions/bundle.mjs";

const {manifest,terms}=collectRoyalSources();
const units=manifest.units;
assert.ok(units.some(u=>u.kind==="label"&&u.text==="Contents"));
assert.ok(terms.has("Moon"));
assert.ok(units.some(u=>u.slots.length>=3));
assert.ok(units.some(u=>u.authored.hi));
assert.deepEqual(collectRoyalSources().manifest,manifest);
const rows=units.map(({id,sourceHash,text})=>({id,sourceHash,text}));
const bundle={version:1,locale:"en",entries:rows};
const checked=inspectEdition(manifest,bundle);assert.equal(checked.complete,true);
const incomplete={...bundle,entries:rows.slice(1)};
assert.deepEqual(inspectEdition(manifest,incomplete).missing.map(u=>u.id),[rows[0].id]);
assert.throws(()=>loadEdition(manifest,incomplete),/Incomplete/);
assert.throws(()=>loadEdition(manifest,{...bundle,entries:[...rows,rows[0]]}),/Duplicate/);
const moved={...rows[0],id:rows[0].id.slice(0,rows[0].id.lastIndexOf("."))+".previous-location"};
const recovered=reconcileEdition(manifest,{...bundle,entries:[moved,...rows.slice(1)]});
assert.equal(recovered.missing.length,0);
assert.deepEqual(recovered.reused,[{from:moved.id,to:rows[0].id}]);
const conflict={...moved,id:moved.id+"2",text:"Alternative draft"};
assert.equal(reconcileEdition(manifest,{...bundle,entries:[moved,conflict,...rows.slice(1)]}).missing.length,1);
const templated=units.find(u=>u.slots.length>=3);
const modify=(id,fields)=>({...bundle,entries:rows.map(row=>row.id===id?{...row,...fields}:row)});
for(const [fields,reason] of [[{sourceHash:"0".repeat(64)},"changed"],[{text:"Missing values"},"slot-mismatch"],[{text:""},"empty"]]){
  const result=inspectEdition(manifest,modify(templated.id,fields));
  assert.equal(result.complete,false);assert.deepEqual(result.invalid,[{id:templated.id,reason}]);
}
const swapped=[...templated.slots].reverse().map(slot=>"{"+slot.key+"}").join(" | ");
const edition=loadEdition(manifest,modify(templated.id,{text:swapped}));
const values=templated.slots.map((_,i)=>"value-"+i);
assert.equal(edition.translate(templated.id,values),[...values].reverse().join(" | "));
assert.throws(()=>edition.translate(templated.id,[]),/argument absent/);
assert.ok(inspectEdition(manifest,{...bundle,locale:"fr"}).invalid.some(row=>row.reason==="copied-source"));

const termLabels=units.filter(u=>u.kind==="label" && ["Nakshatra","Mahadasha"].includes(u.text));
assert.equal(termLabels.length,2);
for(const locale of ["hinglish","fr"]){
  const partial={version:1,locale,entries:termLabels.map(u=>({id:u.id,sourceHash:u.sourceHash,text:u.text}))};
  const checked=inspectEdition(manifest,partial);
  assert.equal(checked.valid.size,locale==="hinglish"?2:0);
}
const prose=units.find(u=>u.kind==="copy" && u.text.includes("Mahadasha") && !u.authored?.hinglish);
if(prose){
 const failed=inspectEdition(manifest,{version:1,locale:"hinglish",entries:[{id:prose.id,sourceHash:prose.sourceHash,text:prose.text}]});
 assert.equal(failed.invalid[0].reason,"copied-source");
}

if(process.argv.includes("--pdf")){
  const dir=mkdtempSync(path.join(os.tmpdir(),"naksharix-royal-edition-"));
  try {
    const staged={...bundle,entries:rows.map(row=>({...row,text:
      row.text==="Contents"?"Staged chapter index":row.text==="Your spelling comparison"?"Staged spelling comparison":row.text}))};
    const write=(name,data)=>writeFileSync(path.join(dir,name),JSON.stringify(data));
    write("bundle.json",staged);
    write("request.json",{slug:"name-correction-report",birth:{name:"Fictional Maira",dateOfBirth:"1992-01-10"},
      extra:{confirmed:true,romanName:"Maira",candidateNames:["Mayra","Mira"]},question:"Can I compare the name Mayra?",asOfUtc:"2026-12-03T10:00:00Z"});
    const cmd=action=>["scripts/royal-edition.mjs",action,path.join(dir,"bundle.json")];
    const output=execFileSync(process.execPath,[...cmd("render"),path.join(dir,"request.json"),path.join(dir,"trial.pdf")],{encoding:"utf8"});
    const receipt=JSON.parse(output.trim().split("\n").at(-1));assert.ok(receipt.usedUnits>20);
    const body=execFileSync("pdftotext",["-raw",path.join(dir,"trial.pdf"),"-"],{encoding:"utf8"}).replace(/\s+/g," ");
    assert.match(body,/staged chapter index/i);assert.match(body,/staged spelling comparison/i);
    assert.match(body,/Maira \(24 -> 6\) \/ Mayra \(22 -> 22\)/);
    const phase=units.find(u=>u.text.startsWith("On {arg0}, Saturn is in"));
    assert.equal(phase.slots.length,5);
    write("bundle.json",modify(phase.id,{text:"Phase {arg4}. Observed on {arg0}, Saturn in {arg1}, house {arg2} from the natal Moon in {arg3}."}));
    write("phase.json",{slug:"sade-sati-report",birth:{name:"Fictional Maira",dateOfBirth:"1992-01-10",timeOfBirth:"08:15",birthPlace:"Delhi",latitude:28.61,longitude:77.20,timezone:5.5},
      extra:{confirmed:true,birthZone:"Asia/Kolkata"},question:"Which Sade Sati phase am I in?",asOfUtc:"2026-12-31T20:00:00Z"});
    execFileSync(process.execPath,[...cmd("render"),path.join(dir,"phase.json"),path.join(dir,"phase.pdf")]);
    const phaseBody=execFileSync("pdftotext",["-raw",path.join(dir,"phase.pdf"),"-"],{encoding:"utf8"}).replace(/\s+/g," ");
    assert.match(phaseBody,/Observed on 2027-01-01, Saturn in [A-Za-z]+, house [0-9]+ from the natal Moon in [A-Za-z]+/);
    for(const locale of ["tcy","kfa","grt","trp"]) {
      write("bundle.json",{...staged,locale});
      assert.throws(()=>execFileSync(process.execPath,cmd("check"),{stdio:"pipe"}),/Command failed/);
    }
    console.log("Staged English PDF readback",JSON.stringify(receipt));
  } finally {rmSync(dir,{recursive:true,force:true});}
}
console.log("ROYAL_EDITION_PASS",JSON.stringify({registered:units.length,terms:terms.size,parameterized:units.filter(u=>u.slots.length).length,files:new Set(units.map(u=>u.file)).size}));
