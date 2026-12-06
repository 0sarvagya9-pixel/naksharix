/** Compiled-site qualification of the existing contextual source aliases.
 * Only exact preview reference journeys; no native approval or production admission.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import htmlParser from "next/dist/compiled/node-html-parser/index.js";
import { sourceLoader } from "../qa-browser-module-loader.mjs";
const base = new URL(process.argv[2] || "http://127.0.0.1:3011");
assert.ok(["127.0.0.1","localhost","[::1]"].includes(base.hostname));
assert.equal(base.pathname,"/");
assert.ok(!base.username && !base.password);
assert.equal(process.env.GLOBAL_LANGUAGE_PREVIEW,"true");
assert.equal(process.env.CI,"true");
const db = new URL(process.env.DATABASE_URL);
assert.equal(db.hostname,"localhost");
assert.equal(db.port,"5432");
assert.equal(db.pathname,"/naksharix");
const sha = b => createHash("sha256").update(b).digest("hex");
const raw = fs.readFileSync("docs/seo-context-alias-sources.json");
const manifest = JSON.parse(raw);
assert.equal(manifest.rows.length,179);
assert.equal(manifest.holds.length,96);
const load=sourceLoader({});
const { contextSourceAnswers }=load("lib/search/context-source-answers.ts");
const { normalizeSearchTerm,readSearchQuery }=load("lib/search/public-search.ts");
const { zodiacSigns,zodiacIntroduction }=load("lib/zodiac.ts");
const now=new Date();
const cases=[];
for(const row of manifest.rows){
  assert.equal(row.decision,"APPROVE_CONTEXTUAL_REFERENCE_ONLY");
  assert.equal(row.sourceDecision,"PASS");
  assert.equal(row.runtimeGate,"preview_only");
  assert.equal(row.nativeAcceptanceClaimed,false);
  assert.equal(row.bareKeyUseClaimed,false);
  assert.equal(row.lookupNormalized,normalizeSearchTerm(row.label));
  for(const orientation of row.family==="tarot-card"?["","upright","reversed"]:[""]){
    const query=row.query+(orientation?" "+orientation:"");
    assert.equal(readSearchQuery(query),query);
    const answers=contextSourceAnswers(query,row.locale,true,"en",row.locale==="es"?"es":undefined,now);
    assert.equal(answers.length,1,query);
    assert.deepEqual(contextSourceAnswers(query,row.locale,false,"en",undefined,now),[]);
    assert.equal(answers[0].sourceTitle,row.label);
    assert.equal(answers[0].sourceLocale,row.locale);
    assert.equal(answers[0].locale,row.family==="tarot-card"&&row.locale==="es"?"es":"en");
    cases.push({row,query,orientation,expected:answers[0]});
  }
}
assert.equal(cases.length,353);
const textOf=n=>n?.text?.replace(/\s+/gu," ").trim();
const norm=s=>s.replace(/\s+/gu," ").trim();
const receipts=[];
const cached=new Map();
async function get(path,locale){
  // English answer language is chosen independently from the source alias locale.
  // Never send private queries, actual customer data or a request off loopback.
  const response=await fetch(new URL(path,base),{redirect:"error",signal:AbortSignal.timeout(45000),
    headers:{"Accept-Language":locale,"Cookie":"naksharix-preview-language="+locale}});
  assert.equal(response.status,200,path);
  const body=await response.text();
  return {body,dom:htmlParser.parse(body),hash:sha(body),http:response.status};
}
function targetPath(href){
  const u=new URL(href,base);assert.equal(u.origin,base.origin);return u.pathname;
}
async function destination(href,readerLocale){
  const path=targetPath(href), key=readerLocale+"\0"+path;
  if(!cached.has(key)) cached.set(key,get(path,readerLocale));
  return cached.get(key);
}
let cursor=0;
async function worker(){
  while(cursor<cases.length){
    const {row,query,orientation,expected}=cases[cursor++];
    const rec={locale:row.locale,topic:row.topic,family:row.family,sourceLabel:row.label,
      originalNormalized:row.lookupNormalized,query,normalized:normalizeSearchTerm(query),
      orientation,sourceTarget:row.target,expectedHref:expected.href,sourceIdentityMode:row.sourceIdentityMode};
    try{
      const s=await get("/search?"+new URLSearchParams({q:query}),row.locale);
      const matches=s.dom.querySelectorAll("[data-search-results] a").filter(x=>x.getAttribute("href")===expected.href);
      assert.equal(matches.length,1,"Exactly one matching rendered answer for "+query);
      const link=matches[0],label=link.querySelector("p[lang='"+row.locale+"']");
      assert.equal(textOf(label),norm(row.label),"Exact source label");
      assert.equal(label.getAttribute("dir"),"auto");
      assert.equal(link.getAttribute("lang"),expected.locale);
      assert.equal(textOf(link.querySelector("h3")),norm(expected.heading));
      assert.ok(textOf(link).includes(norm(expected.answer)),"Rendered answer equals existing reference");
      assert.ok(s.dom.querySelector('meta[name="robots"]')?.getAttribute("content")?.includes("noindex"));
      const d=await destination(expected.href,expected.locale),u=new URL(expected.href,base);
      const canonical=d.dom.querySelector('link[rel="canonical"]')?.getAttribute("href");
      assert.equal(new URL(canonical).pathname,u.pathname);
      const target=u.hash?d.dom.getElementById(decodeURIComponent(u.hash.slice(1))):d.dom.querySelector("h1");
      assert.ok(target,"Destination content missing");
      if(row.family==="tarot-card"){
        const card=target.closest("details");
        assert.equal(textOf(card?.querySelector("summary")),norm(expected.heading));
        const passages=target.querySelectorAll("dd").map(textOf);
        assert.ok(passages.length>=2);
        assert.ok(passages.some(x=>norm(expected.answer).includes(x)),"Reference passage not present");
      }else if(row.family==="rashi"){
        const sign=zodiacSigns.find(x=>x.slug===row.target);
        assert.ok(sign);
        assert.ok(textOf(d.dom).includes(norm(zodiacIntroduction(sign))));
      }else if(row.family==="festival"){
        assert.ok(u.hash.startsWith("#observance-"));
        assert.ok(target.closest("article")?.querySelector("time"));
        assert.ok(norm(expected.heading).includes(textOf(target))||textOf(target).includes(norm(expected.heading)));
      }else if(row.family==="tithi"){
        assert.equal(textOf(target.querySelector("th"))?.toLowerCase(),row.target);
      }
      Object.assign(rec,{status:"pass",href:expected.href,heading:expected.heading,
        answerSha256:sha(expected.answer),searchSHA256:s.hash,destinationSHA256:d.hash,
        destinationCanonical:canonical,sourceLabelRendered:true,searchHTTP:s.http,destinationHTTP:d.http,
        answerLocale:expected.locale,runtimeGate:"preview_only",nativeApproved:false,productionApproved:false,bareKeyPromoted:false});
    }catch(e){Object.assign(rec,{status:"fail",reason:String(e.message).slice(0,500)});}
    receipts.push(rec);
  }
}
await Promise.all(Array.from({length:4},worker));
receipts.sort((a,b)=>a.locale.localeCompare(b.locale)||a.query.localeCompare(b.query));
const unique=new Set(receipts.map(r=>r.locale+"\0"+r.normalized));
assert.equal(unique.size,receipts.length);
const result={schemaVersion:1,sourceCommit:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),
  applicationSourceCommit:"92b867acbaa396302053fd294b824cc6baf1d38e",manifestSha256:sha(raw),environment:"isolated compiled language preview",
  checkedAt:new Date().toISOString(),total:receipts.length,passed:receipts.filter(r=>r.status==="pass").length,
  locales:new Set(receipts.map(r=>r.locale)).size,destinations:cached.size,
  nativeApprovals:0,productionAdmissions:0,bareKeyPromotions:0,rows:receipts};
fs.writeFileSync(process.argv[3]||"context-seo-http.json",JSON.stringify(result,null,2)+"\n");
console.log("CONTEXT_SEO_HTTP="+JSON.stringify({...result,rows:undefined,failures:receipts.filter(r=>r.status==="fail").map(r=>({locale:r.locale,query:r.query,reason:r.reason}))}));
assert.equal(result.passed,result.total,"Contextual queries must reach exact rendered content");
