import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {loadProviderExtension} from "./royal-editions/provider-extension.mjs";

const source=JSON.parse(readFileSync(new URL("./royal-editions/provider-editions/bn.json",import.meta.url),"utf8"));
const term=value=>new Map([["Sun","সূর্য"],["Mercury","বুধ"]]).get(value)??value;
const ext=loadProviderExtension("bn",{registry:source,term});
const units=source.modules.flatMap(module=>module.units);
const select=original=>units.find(unit=>unit.source===original);
assert.equal(ext.size,250);
assert.equal(source.nativeReviewPassed,0);
assert.equal(loadProviderExtension("fr"),undefined);
assert.equal(ext.apply(select("Ground inspiration through simple daily discipline.").id),
  select("Ground inspiration through simple daily discipline.").text);
const positions=select("{arg0} and {arg1} are in the same sign/house.");
assert.equal(ext.apply(positions.id,["Sun","Mercury"]),"সূর্য ও বুধ একই রাশিতে বা একই ভাবে রয়েছে।");
assert.throws(()=>ext.apply(positions.id,["Sun"]),/Missing provider argument/);
const ranges=select("Moved from D1 house {arg0} to Chalit house {arg1}.");
assert.ok(ext.apply(ranges.id,[3,11]).includes("11"));
assert.ok(ext.apply(ranges.id,[3,11]).includes("3"));
assert.equal(ext.previewTitle("STAGED EDITORIAL PREVIEW | ","কাল্পনিক"),"সম্পাদকীয় খসড়ার পূর্বরূপ | কাল্পনিক");
assert.throws(()=>ext.previewTitle("Changed source | ","কাল্পনিক"),/Changed staged/);
const changed=structuredClone(source);changed.modules[0].units[0].source+="?";
assert.throws(()=>loadProviderExtension("bn",{registry:changed}),/Invalid provider/);
const modified=structuredClone(source);modified.modules[0].sourceSha256="";
assert.throws(()=>loadProviderExtension("bn",{registry:modified}),/Changed provider module/);
const tampered=structuredClone(source);tampered.modules[0].units[0].text+=" {arg42}";
assert.throws(()=>loadProviderExtension("bn",{registry:tampered}),/Invalid provider/);
console.log(JSON.stringify({providerUnits:ext.size,strictSourceAnchors:true,calculatedValuesPreserved:true,staleSourcesRefused:true,nativeReviewPassed:0}));
