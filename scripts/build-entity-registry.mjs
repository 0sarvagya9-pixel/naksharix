// The manifest is a reproducible projection of the owning modules, never a publication or pricing authority.
// Run from repository root: node scripts/build-entity-registry.mjs <output.json>
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync, writeFileSync} from "node:fs";
import ts from "typescript";
import {gunzipSync} from "node:zlib";
import {sourceLoader} from "./qa-browser-module-loader.mjs";
import {sourceReferenceConcepts} from "./knowledge/seo-reference-concepts.mjs";
import {additionalEditorialConcepts} from "./knowledge/seo-editorial-concepts.mjs";
import {currentSourceInventory} from "./knowledge/current-source-inventory.mjs";

const output=process.argv[2];
if(!output) throw Error("Expected output JSON path");
const load=sourceLoader(), {canonicalEntityId:id}=load("lib/knowledge/entity-id.ts");
const sources=new Map(), entities=new Map(), edges=[], consumers=[];
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
const sha=v=>createHash("sha256").update(v).digest("hex");
const local=path=>readFileSync(path,"utf8");
function source(path){
  if(!sources.has(path))sources.set(path,{path,revision:null,sha256:sha(readFileSync(path))});
  return path;
}
function add(kind,key,name,origin,data,{status="active",owner=kind,review="source-indexed",aliases=[],route=null}={}){
  const entityId=id(kind,key);
  assert(!entities.has(entityId),"Duplicate "+entityId);
  const labels=typeof name==="string"?{en:name}:name;
  assert(Object.keys(labels).length && Object.values(labels).every(v=>typeof v==="string"&&v.trim()),"Empty label "+entityId);
  const sourceHash=sha(JSON.stringify(stable(data)));
  entities.set(entityId,{id:entityId,kind,key,source:origin,sourceHash,labels,status,owner,review,aliases,route});
  return entityId;
}
function relate(from,to,relation){edges.push({from,to,relation});}
function syntax(path){
  return ts.createSourceFile(path,local(path),ts.ScriptTarget.Latest,true,path.endsWith("tsx")?ts.ScriptKind.TSX:ts.ScriptKind.TS);
}
function arrayLiteral(path,name){
  const file=syntax(path);
  for(const stmt of file.statements)if(ts.isVariableStatement(stmt))for(const decl of stmt.declarationList.declarations)
    if(decl.name.getText(file)===name&&ts.isArrayLiteralExpression(decl.initializer))return [...decl.initializer.elements];
  throw Error("Source array missing: "+path+"#"+name);
}
const snapshot=JSON.parse(gunzipSync(readFileSync("fixtures/knowledge/pr168-source-topics-v1.json.gz")));
source("fixtures/knowledge/pr168-source-topics-v1.json.gz");
// The immutable snapshot protects established IDs. Current owners supply current
// semantics, gates and provenance; a historical language or noindex value must
// not silently survive a legitimate source change.
const currentInventory=currentSourceInventory();
const currentTopics=new Map(currentInventory.topics.map(topic=>[topic.id,topic]));
assert.equal(currentTopics.size,currentInventory.topics.length,"Duplicate current source identity");
for(const [path,digest] of Object.entries(currentInventory.sourceDigests)){
  assert.equal(sha(local(path)),digest,"Current ontology source changed during build: "+path);
  source(path);
}
source("scripts/knowledge/current-source-inventory.mjs");
source("scripts/build-entity-registry.mjs");
const pageByUrl=new Map();
for(const [path,sha256] of Object.entries(snapshot.sourceDigests)){
  sources.set(snapshot.commit+":"+path,{path,revision:snapshot.commit,sha256});
}
for(const historical of snapshot.topics){
  const topic=currentTopics.get(historical.id);
  assert(topic,"Established source identity removed: "+historical.id);
  assert.equal(topic.kind,historical.kind,"Established semantic kind changed: "+topic.id);
  const [kind,...parts]=topic.id.split(":"), key=parts.join(":");
  const status=["held","private"].includes(topic.availability)?"held":"active";
  const labels={...snapshot.canonicalLabels[topic.id],en:topic.label};
  const eid=add(kind,key,labels,source(topic.evidence),topic,{status,owner:"source-ontology",route:topic.targets.en??null});
  assert.equal(eid,topic.id,"Existing source ID changed");
  const entity=entities.get(eid);
  entity.historicalSource=snapshot.commit+":"+historical.evidence;
  entity.semanticType=topic.kind;entity.availability=topic.availability;
  entity.targets=topic.targets;
  if(topic.attributes)entity.attributes=topic.attributes;
  if(topic.parent)relate(eid,topic.parent,"parent");
  if(kind==="page"&&topic.targets.en)pageByUrl.set(topic.targets.en,eid);
}
// The frozen source snapshot predates these already established concepts.
// Keep their IDs, separate physical phases from tithis, and retain AI gates.
source("scripts/knowledge/seo-reference-concepts.mjs");
source("scripts/knowledge/seo-editorial-concepts.mjs");
const additiveConcepts=[...sourceReferenceConcepts({load,read:local}),
  ...additionalEditorialConcepts({load,read:local,establishedIds:new Set(entities.keys())})];
assert.deepEqual([...currentTopics.keys()].sort(),[...snapshot.topics.map(topic=>topic.id),...additiveConcepts.map(topic=>topic.id)].sort(),
  "Current concept additions need explicit source admission");
for(const topic of additiveConcepts){
  const [kind,...parts]=topic.id.split(":"),key=parts.join(":");
  const dependencySources=[topic.evidence,...topic.sourceDependencies].map(path=>{
    source(path);return {source:path,sha256:sources.get(path).sha256};
  });
  const eid=add(kind,key,topic.label,source(topic.evidence),{topic,dependencySources},
    {status:topic.registryStatus,owner:"source-ontology",route:topic.targets.en??null});
  Object.assign(entities.get(eid),{semanticType:topic.kind,availability:topic.availability,
    targets:topic.targets,attributes:topic.attributes,dependencies:dependencySources});
  if(topic.parent)relate(eid,topic.parent,"parent");
}
function attach(eid,origin,payload,values={}){
  const e=entities.get(eid);assert(e,"Missing source entity "+eid);
  const sourceHash=sha(JSON.stringify(stable(payload)));
  e.dependencies??=[];
  e.dependencies.push({source:origin,sha256:sourceHash});
  e.sourceHash=sha(JSON.stringify([e.sourceHash,sourceHash]));
  Object.assign(e,values);
  return eid;
}
const catalogue="lib/manual-catalogue.ts", current=load(catalogue);
const frozenShop=JSON.parse(gunzipSync(readFileSync("fixtures/knowledge/pr170-planned-products-v1.json.gz")));
source("fixtures/knowledge/pr170-planned-products-v1.json.gz");
for(const [path,sha256] of Object.entries(frozenShop.digests)){
  sources.set(frozenShop.commit+":"+path,{path,revision:frozenShop.commit,sha256});
}
const useLocalDrafts=Array.isArray(current.plannedShopProducts);
const shop=useLocalDrafts?current:{shopCategories:frozenShop.categories,plannedShopProducts:frozenShop.planned};
const draftSource=useLocalDrafts?source(catalogue):frozenShop.commit+":"+frozenShop.file;
for(const c of shop.shopCategories)add("shop-category",c.key,{en:c.en,hi:c.hi,hinglish:c.hinglish},draftSource,c,{owner:"shop"});
for(const [rows,origin,planned] of [[current.shopProducts,source(catalogue),false],[shop.plannedShopProducts,draftSource,true]]){
  for(const p of rows){
    const state=planned?"planned":p.status==="active"?"active":"held";
    const fields={status:state,owner:"shop",aliases:[p.slug],route:"/shop/"+p.slug};
    const product=planned?add("product",p.id,p.name,origin,p,fields)
      :attach(id("product",p.slug),origin,p,{...fields,labels:p.name,sourceCatalogueId:p.id});
    if(planned&&!useLocalDrafts)entities.get(product).sourceHash=p.sourceHash;
    relate(product,id("shop-category",p.category),"category");
  }
}
const checkoutPath="lib/reports/checkout-catalogue.ts",checkout=load(checkoutPath);
source(checkoutPath);
for(const r of current.manualReports){
  const paid=checkout.getManualReportCheckout(r.slug);
  assert(paid,"Unmapped report "+r.slug);
  attach(id("report",r.slug),source(catalogue),{report:r,paidId:paid.reportId},{labels:r.name,owner:"reports",aliases:[paid.reportId]});
}
const packs="lib/digital-packages/catalogue.ts";
for(const p of load(packs).packageDefinitions){
  const pkg=attach(id("digital-package",p.key),source(packs),p,{owner:"digital-packages"});
  for(const k of new Set(p.kinds)){
    let target=id("report",k);
    if(!entities.has(target)){
      target=id("digital-component",k);
      if(!entities.has(target))add("digital-component",k,k,source(packs),k,{owner:"digital-packages"});
    }
    relate(pkg,target,"includes");
  }
}
const pujaPath="lib/puja/service-catalogue.ts",puja=load(pujaPath);
for(const p of puja.allPujaTopics){
  const eid=id("puja",p.id);
  if(entities.has(eid))attach(eid,source(pujaPath),p,{status:"held",owner:"puja"});
  else add("puja",p.id,p.name,source(pujaPath),p,{status:"held",owner:"puja"});
}
for(const e of puja.kumbhEvents)relate(id("puja",e.id),id("kumbh",e.id),"associated-event");
const expert="lib/expert-services/contract.ts";
for(const [key,title] of Object.entries(load(expert).expertNames))add("expert-service",key,title,source(expert),{key,title},{owner:"consultations",status:"held"});
const defer="lib/deferred-services/contract.ts";
for(const d of load(defer).SERVICES)add("service",d.kind,d.title,source(defer),d,{owner:"operations",status:"deferred",aliases:[d.id]});
const business="lib/business-integrations/contract.ts";
for(const s of load(business).businessScopes)add("integration",s,s,source(business),s,{owner:"business-integrations",status:"held"});

const calc="components/free-calculators-content.tsx";
for(const item of arrayLiteral(calc,"calculators")){
  assert(ts.isCallExpression(item)&&item.expression.getText()==="active","Calculator adapter requires review");
  const [key,,href,,en,hi,hinglish]=item.arguments.map(arg=>arg.text);
  const eid=pageByUrl.get(href);
  if(eid)attach(eid,source(calc),item.getText(),{owner:"calculators",aliases:[key],labels:{en,hi,hinglish}});
  else add("calculator",key,{en,hi,hinglish},source(calc),item.getText(),{owner:"calculators",route:href});
  consumers.push({consumer:"calculator-catalogue",source:calc,key,entityId:eid??id("calculator",key),route:href});
}
const search="lib/search/public-catalogue.ts";
for(const t of load(search).publicSearchTools){
  if(!pageByUrl.has(t.href)&&![...entities.values()].some(e=>e.route===t.href))add("public-tool",t.href,t.title,source(search),t,{owner:"site",route:t.href});
  const expected=pageByUrl.get(t.href)??[...entities.values()].find(e=>e.route===t.href)?.id;
  assert.equal(t.entityId,expected,"Public tool must reuse its canonical identity: "+t.href);
}
// Bind real catalogue consumers; availability and current-year keywords still
// belong to their existing runtime gates, not this identity-only projection.
for(const entry of load(search).publicSearchCatalogue(current.shopProducts)){
  assert(entities.has(entry.entityId),"Unresolved public search consumer: "+entry.href);
  consumers.push({consumer:"public-search",source:source(search),key:entry.href,entityId:entry.entityId,route:entry.href});
}
const hrs="lib/horoscope/constants.ts",h=load(hrs);
for(const [key,v] of Object.entries(h.horoscopePageConfig)){
  const eid=pageByUrl.get(v.path);
  if(eid)attach(eid,source(hrs),v,{owner:"horoscope",aliases:[key],labels:v.titles});
  else add("horoscope-category",key,v.titles,source(hrs),v,{route:v.path});
}
for(const opt of h.zodiacOptions)attach(id("rashi",opt.slug),source(hrs),opt,{labels:opt.labels,owner:"astrology"});
for(const opt of h.chineseOptions)add("chinese-zodiac",opt.slug,opt.labels,source(hrs),opt,{owner:"astrology"});
const terms="lib/localization/vedic-terminology.json",lexicon=JSON.parse(local(terms));
for(const v of lexicon.entries){
  // Rahu/Ketu are already Grahas. Link glossary provenance without creating the same body twice.
  const existingId={rahu:"graha:rahu",ketu:"graha:ketu",manglik:"dosha:manglik"}[v.id];
  if(existingId){
    attach(existingId,source(terms),v,{terminology:{key:v.id,version:lexicon.schemaVersion,review:"native-and-domain-review-pending"}});
    consumers.push({consumer:"localization-terminology",source:terms,key:v.id,entityId:existingId});
    continue;
  }
  const term=add("term",v.id,{en:v.canonical,"und-Deva":v.devanagari},source(terms),v,{owner:"terminology",review:"native-and-domain-review-pending"});
  consumers.push({consumer:"localization-terminology",source:terms,key:v.id,entityId:term});
}
const free="lib/learning/lessons.ts",course="lib/learning/paid-course-contract.ts";
for(const k of load(free).FREE_LESSON_IDS)add("free-lesson",k,k,source(free),k,{owner:"learning"});
for(const m of load(course).courseModules){
  const lesson=add("course-module",m.id,m.objective,source(course),m,{owner:"learning"});
  relate(id("digital-package","astrology-course"),lesson,"includes");
}
for(const [kind,parent] of [["bhava","bhava"],["nakshatra","nakshatra"],["rashi","rashi"],["graha","graha"],["tithi","tithi"],["karana","karana"],["panchang-yoga","yoga"]]){
  for(const row of entities.values())if(row.kind===kind && !row.key.includes(":"))relate(row.id,id("term",parent),"instance-of");
}
// These fields are actual entity-ID references in the upstream ontology. Each list position has meaning.
for(const entity of entities.values()){
  const attrs=entity.attributes??{};
  for(const key of ["ruler","graha","sign"]){
    if(attrs[key])relate(entity.id,attrs[key],key);
  }
  for(const key of ["lords","grahas","nakshatras","moonSigns"]){
    if(attrs[key])attrs[key].forEach((target,index)=>relate(entity.id,target,key+"-"+(index+1)));
  }
}
for(const e of edges)assert(entities.has(e.from)&&entities.has(e.to)&&e.from!==e.to,"Invalid link: "+JSON.stringify(e));
const order=(a,b)=>a<b?-1:a>b?1:0;
const document={
  version:1,scope:"Status describes the source definition or its explicit hold. Runtime stock, prices, fulfilment, provider activation, audience eligibility and translations require their own gates.",
  languageTags:{en:"en-Latn",hi:"hi-Deva",hinglish:"hi-Latn","und-Deva":"und-Deva"},
  translationDependency:["entity.id","entity.sourceHash","targetLocale","targetScript","reviewStatus"],
  sources:Object.fromEntries([...sources].sort(([a],[b])=>order(a,b))),
  entities:[...entities.values()].sort((a,b)=>order(a.id,b.id)),edges:edges.sort((a,b)=>order(JSON.stringify(a),JSON.stringify(b))),
  consumers:consumers.sort((a,b)=>order(JSON.stringify(a),JSON.stringify(b)))
};
writeFileSync(output,JSON.stringify(document,null,2)+"\n");
console.log(JSON.stringify({entities:entities.size,edges:edges.length,sources:sources.size,output}));
