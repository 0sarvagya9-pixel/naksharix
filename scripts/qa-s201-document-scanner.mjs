import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { sourceLoader } from "./qa-browser-module-loader.mjs";

const setting={PROVIDER_DOCUMENT_INTAKE_ENABLED:"false"};
const load=sourceLoader({"server-only":{},"@/lib/env":{env:setting}});
const {runClamScan,scanProviderPdf,providerDocumentIntakeEnabled}=load("lib/astrologers/document-scan.ts");
const dir=await mkdtemp(path.join(tmpdir(),"nx-clam-fixture-"));
try{
 const marker="NAKSHARIX-SYNTHETIC-ANTIVIRUS-CHECK-20261205";
 const sig=path.join(dir,"synthetic.ndb");
 await writeFile(sig,"Naksharix.Synthetic.Test:0:*:"+Buffer.from(marker).toString("hex")+"\n");
 const normal=Buffer.from("%PDF-1.4\n% benign synthetic fixture\n%%EOF\n");
 const flagged=Buffer.from("%PDF-1.4\n% "+marker+"\n%%EOF\n");
 assert.equal(providerDocumentIntakeEnabled(),false);
 assert.equal(await scanProviderPdf(normal),"unavailable");
 assert.equal(await runClamScan(normal,sig),"clean");
 assert.equal(await runClamScan(flagged,sig),"infected");
 assert.equal(await runClamScan(normal,path.join(dir,"missing.ndb")),"unavailable");
 assert.equal(await runClamScan(new Uint8Array(1048577),sig),"unavailable");
 console.log("S201_ACTUAL_CLAMAV_FIXTURE_PASS "+JSON.stringify({cases:6,version:execFileSync("clamscan",["--version"],{encoding:"utf8"}).trim(),scope:"Actual local ClamAV engine with a harmless custom fixture signature; default-off route contract. Does not certify production signature freshness, live scanner provisioning or all malware detection."}));
}finally{await rm(dir,{recursive:true,force:true});}
