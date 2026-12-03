// Freeze the existing SEO extractor's output as provenance for the common registry.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync,writeFileSync} from "node:fs";
import path from "node:path";
import {gzipSync} from "node:zlib";
const [repo,input,output]=process.argv.slice(2);
if(!output)throw Error("Expected source checkout, inventory JSON and snapshot output");
const v=JSON.parse(readFileSync(input));
const head=execFileSync("git",["-C",repo,"rev-parse","HEAD"],{encoding:"utf8"}).trim();
assert.equal(v.baselineCommit,head);
for(const [file,digest] of Object.entries(v.sourceDigests)){
  const bytes=readFileSync(path.join(repo,file));
  assert.equal(createHash("sha256").update(bytes).digest("hex"),digest,"Source drift: "+file);
}
const labels={};
for(const c of v.candidates)if(c.kind==="canonical"&&["en","hi","hinglish"].includes(c.locale)){
  const names=labels[c.topic]??={};names[c.locale]??=c.text;
}
const data={commit:head,sourceDigests:v.sourceDigests,topics:v.topics,canonicalLabels:labels};
writeFileSync(output,gzipSync(JSON.stringify(data),{level:9}));
console.log(JSON.stringify({commit:head,sources:Object.keys(v.sourceDigests).length,topics:v.topics.length}));
