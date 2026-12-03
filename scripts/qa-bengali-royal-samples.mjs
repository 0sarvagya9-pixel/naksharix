import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {PDFDocument,PDFName} from "pdf-lib";
import path from "node:path";

const [address,mode]=process.argv.slice(2);
const origin=new URL(address);
if(!["localhost","127.0.0.1"].includes(origin.hostname)||!["enabled","disabled"].includes(mode))
 throw Error("Use a local Next server URL and enabled or disabled");
const receipt=JSON.parse(readFileSync("lib/reports/bengali-sample-receipt.json","utf8"));
assert.equal(receipt.samples.length,15);
assert.equal(new Set(receipt.samples.map(entry=>entry.sku)).size,15);
const url=path=>new URL(path,origin);
const sampleRoute=sku=>"/reports/"+sku+"/sample/bn";
for(const sample of receipt.samples){
 const response=await fetch(url(sampleRoute(sample.sku)));
 assert.equal(response.status,mode==="enabled"?200:404,sample.sku);
 if(mode==="disabled")continue;
 assert.match(response.headers.get("Cache-Control"),/no-store/);
 assert.equal(response.headers.get("Content-Language"),"bn");
 assert.match(response.headers.get("Content-Disposition"),/^inline;/);
 assert.match(response.headers.get("X-Robots-Tag"),/noindex/);
 const bytes=Buffer.from(await response.arrayBuffer());
 assert.equal(createHash("sha256").update(bytes).digest("hex"),sample.sha256,sample.sku);
 assert.deepEqual(bytes,readFileSync(path.join("artifacts","royal-sample-previews","bn",sample.sha256,sample.sku+".pdf")));
 const pdf=await PDFDocument.load(bytes,{updateMetadata:false});
 assert.equal(pdf.getPageCount(),3);
 assert.equal(pdf.catalog.lookup(PDFName.of("Lang")).decodeText(),"bn");
}
for(const missing of ["/reports/unknown-sku/sample/bn","/reports/career-report/sample/bad-locale"]){
 assert.equal((await fetch(url(missing))).status,404,missing);
}
const page=await fetch(url("/reports/career-report"));
assert.equal(page.status,200);
const html=await page.text();
assert.equal(html.includes('href="'+sampleRoute("career-report")+'"'),mode==="enabled");
console.log("BENGALI_SAMPLE_HTTP_PASS",{mode,skus:receipt.samples.length,wrongRoutes:2,checkedDetailLink:true});
