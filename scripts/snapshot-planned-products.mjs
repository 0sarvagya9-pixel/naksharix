// Preserve Shop's approved projection while its unmerged catalogue is owned by a separate branch.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync,writeFileSync} from "node:fs";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {gzipSync} from "node:zlib";
import {sourceLoader} from "./qa-browser-module-loader.mjs";
const [root,output]=process.argv.slice(2);
if(!output)throw Error("Expected shop checkout and snapshot output");
const file="lib/manual-catalogue.ts",commit=execFileSync("git",["-C",root,"rev-parse","HEAD"],{encoding:"utf8"}).trim();
const sha=value=>createHash("sha256").update(value).digest("hex");
const checked=rel=>{
  const actual=readFileSync(path.join(root,rel));
  assert.equal(sha(actual),sha(execFileSync("git",["-C",root,"show",commit+":"+rel],{maxBuffer:8e6})),rel+" modified");
  return actual;
};
const deps=["lib/shop/merchant-feed.mjs","lib/shop/real-photo-seeds.ts","lib/shop/market-price-seeds.ts",file];
if(checked(file).toString("utf8").includes('from "@/lib/shop/accepted-concept-assets"')){
  deps.splice(-1,0,"lib/shop/accepted-concept-assets.ts");
}
const digests=Object.fromEntries(deps.map(p=>[p,sha(checked(p))]));
const merchant=await import(pathToFileURL(path.resolve(root,deps[0])).href);
const overrides={"@/lib/shop/merchant-feed.mjs":merchant};
for(const p of deps.slice(1,-1))overrides["@/"+p.slice(0,-3)]=sourceLoader()(path.resolve(root,p));
const shop=sourceLoader(overrides)(path.resolve(root,file));
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
const planned=shop.plannedShopProducts.map(p=>({id:p.id,slug:p.slug,category:p.category,name:p.name,status:p.status,
  sourceHash:sha(JSON.stringify(stable(p)))}));
assert(planned.every(p=>p.status==="inactive"),"Planned product status changed; reconcile item ownership");
writeFileSync(output,gzipSync(JSON.stringify({commit,file,digests,categories:shop.shopCategories,planned}),{level:9}));
console.log(JSON.stringify({commit,planned:planned.length,categories:shop.shopCategories.length}));
