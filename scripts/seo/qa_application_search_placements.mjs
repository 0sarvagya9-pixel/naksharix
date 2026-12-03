/** Run against a disposable migrated PostgreSQL database and its compiled loopback Next server. */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";
const require = createRequire(import.meta.url);
const { parse } = require("next/dist/compiled/node-html-parser/index.js");
const local = value => {
  const url = new URL(value);
  assert.ok(["localhost","127.0.0.1","[::1]"].includes(url.hostname));
  return url;
};
const origin = local(process.env.SEARCH_QA_ORIGIN);
assert.equal(origin.protocol, "http:");
local(process.env.DATABASE_URL);
const db = new PrismaClient();
try {
  const rows = await db.$queryRaw`SELECT p.locale,p.term,p.path,p."applicationReceipt" AS receipt,
    p."applicationPageHash" AS hash,r.revision,d.locale AS "documentLocale"
    FROM "PublicSearchPlacement" p
    JOIN "PublicSearchApplicationRun" r ON p."applicationReceipt"=r.receipt
    JOIN "PublicSearchSource" s ON s.path=p.path
    JOIN "PublicSearchDocument" d ON d.path=s.path AND d."runId"=s."runId"
    ORDER BY p.locale,p.term,p.path`;
  assert.ok(rows.length);
  const tasks=rows.flatMap(row=>["en","hi","hinglish"].map(language=>({row,language})));
  let rendered=0, passages=0;
  async function check() {
    while(tasks.length) {
      const {row,language}=tasks.pop();
      assert.match(row.receipt,/^[a-f0-9]{64}$/);
      assert.match(row.hash,/^[a-f0-9]{64}$/);
      assert.match(row.revision,/^[a-f0-9]{40}$/);
      assert.equal(row.documentLocale,row.locale==="hinglish"?"hi-Latn":row.locale);
      const url = new URL("/search",origin);
      url.searchParams.set("q",row.term);
      const response = await fetch(url,{headers:{cookie:"naksharix-language="+language}});
      assert.equal(response.status,200);
      const html = parse(await response.text());
      const surface = html.querySelector("[data-search-results]");
      assert.ok(surface,"Search result output missing for "+row.path);
      const target = surface.querySelectorAll("a").find(a=>a.getAttribute("href")?.split("#")[0]===row.path);
      assert.ok(target,"Missing "+row.path+" in "+language+" for "+row.term);
      assert.ok(target.querySelector("h3")?.text.trim());
      if(target.getAttribute("href").includes("#"))passages++;
      rendered++;
    }
  }
  await Promise.all(Array.from({length:4},check));
  console.log(JSON.stringify({placements:rows.length,sourcePages:new Set(rows.map(r=>r.path)).size,
    renderedAcrossThreeInterfaces:rendered,renderedAsDirectPassages:passages}));
} finally {
  await db.$disconnect();
}
