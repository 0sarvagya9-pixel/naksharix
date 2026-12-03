import assert from "node:assert/strict";
import {mkdirSync, readFileSync, writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import Module from "node:module";
import path from "node:path";
const require=createRequire(import.meta.url), ts=require("typescript");
const original=Module._resolveFilename, load=Module._load;
Module._resolveFilename=function(name,...args){return original.call(this,name.startsWith("@/")?path.resolve(name.slice(2)):name,...args);};
Module._load=function(name,...args){return name==="server-only"?{}:load.call(this,name,...args);};
require.extensions[".ts"]=(mod,file)=>mod._compile(ts.transpileModule(readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);

const {createHash}=require("node:crypto");
const {PDFDocument,PDFName}=require("pdf-lib");
const {packageDraftSchema, preparePackageItems}=require("@/lib/digital-packages/input");
const {PACKAGE_TERMS_VERSION}=require("@/lib/digital-packages/catalogue");
const {renderPackageItem}=require("@/lib/digital-packages/render");
const {regionalBusinessLocales}=require("@/lib/digital-packages/business-editions");
const {businessEditionCopy}=require("@/lib/digital-packages/business-edition-copy");
const {documentCopy}=require("@/lib/digital-packages/package-document-copy");
const {calendarReflection}=require("@/lib/numerology");
const source=documentCopy("en");
const keys=Object.keys(businessEditionCopy.es).filter(key=>key!=="meanings").sort();
const units=Object.fromEntries(keys.map(key=>[key,source[key]]));
for(let root=1;root<=9;root++)units["root."+root]=calendarReflection(root,"en").meaning;
const digest=createHash("sha256").update(JSON.stringify(units)).digest("hex");
assert.equal(digest,"bb7013ee30c62c6eed23ae9dc1402d84457d03ee215df336dff96869432c709d",
  "Reconcile changed English business-name text with each regional document edition.");
const draft={clientIntent:"ea3fd234-52cb-44a2-9233-a43e05d6ed13",productKey:"business-name-numerology",version:"v1",pricePaise:10000,termsVersion:PACKAGE_TERMS_VERSION,accepted:true,language:"en",subjects:[],names:["Atlas","Sol"],question:""};
const counts={};
for(const documentLocale of regionalBusinessLocales){
 const parsed=packageDraftSchema.parse({...draft,documentLocale});
 assert.throws(()=>preparePackageItems(parsed),/preview/);
 assert.throws(()=>preparePackageItems({...parsed,productKey:"astrology-workbook"},true),/business-name preview/);
 const [item]=preparePackageItems(parsed,true);
 const packet=businessEditionCopy[documentLocale];
 assert.equal(packet.meanings.length,9);
 assert.deepEqual(Object.keys(packet).sort(),Object.keys(businessEditionCopy.es).sort());
 for(const key of keys)assert.ok(typeof packet[key]==="string"&&packet[key].length>3&&packet[key]!==units[key],documentLocale+":"+key);
 assert.equal(new Set(packet.meanings).size,9);
 const bytes=await renderPackageItem({...item,id:"synthetic-"+documentLocale},new Date("2026-11-25T12:00:00Z"));
 const doc=await PDFDocument.load(bytes);
 assert.equal(doc.getTitle(),"Naksharix | "+packet.business);
 assert.equal(doc.catalog.lookup(PDFName.of("Lang")).decodeText(),documentLocale);
 assert.ok(doc.getPageCount()>=4);
 counts[documentLocale]=doc.getPageCount();
 if(process.env.REGIONAL_BUSINESS_OUTPUT){mkdirSync(process.env.REGIONAL_BUSINESS_OUTPUT,{recursive:true});writeFileSync(path.join(process.env.REGIONAL_BUSINESS_OUTPUT,documentLocale+".pdf"),bytes);}
}
assert.equal(packageDraftSchema.safeParse({...draft,documentLocale:"xyz"}).success,false);
console.log("REGIONAL_BUSINESS_EDITIONS_PASS",JSON.stringify({documents:counts,sourceUnits:Object.keys(units).length,pricesChanged:0}));
