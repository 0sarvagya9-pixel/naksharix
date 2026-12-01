// Protected, offline-API acceptance. Database access uses existing server-only env.
// Performs aggregate reads and one disabled-gate check; NEVER calls OpenAI.
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {join,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {neon} from "@neondatabase/serverless";
import {createStore} from "./runner.mjs";
async function main(){
 assert.equal(process.env.VERCEL_ENV,"preview");
 assert.equal(process.env.VERCEL_GIT_COMMIT_REF,"ops/naksharix-marketing-engine-20261130");
 assert.notEqual(process.env.NX_MARKETING_RECURRING_ENABLE,"true");
 assert.ok(process.env.DATABASE_URL,"Private database configuration missing");
 const store=createStore(neon(process.env.DATABASE_URL));
 const before=await store.status();
 assert.equal(before.enabled,false);assert.equal(before.history_intact,true);
 assert.equal(Number(before.entries),11);assert.equal(Number(before.reserved_cents),75);assert.equal(Number(before.unresolved),1);
 const deny=await store.reserve("qa-protected-preview-20261201");
 assert.equal(deny.allowed,false);assert.equal(deny.reason,"DISABLED");assert.equal(Number(deny.cents),0);
 const after=await store.status();assert.deepEqual(after,before);
 const receipt={status:"PASS_PERSISTENT_RUNTIME_DISABLED",entries:Number(after.entries),reservedCents:Number(after.reserved_cents),unresolved:Number(after.unresolved),approvedPending:Number(after.approved_pending),historyIntact:true,disabledGate:"PASS",newApiRequests:0,providerBalance:"NOT_VERIFIED",providerHardLimit:"NOT_VERIFIED"};
 const out=join(dirname(fileURLToPath(import.meta.url)),"../.acceptance-public");await mkdir(out,{recursive:true});
 await writeFile(join(out,"receipt.json"),JSON.stringify(receipt,null,2));
 await writeFile(join(out,"index.html"),"<!doctype html><html><head><meta name=robots content=noindex,nofollow><title>NAKSHARIX database runtime acceptance</title></head><body><h1>Persistent runtime acceptance PASS</h1><p>11 historical reservations; USD 0.75 held; billing gate disabled; no new API requests.</p><a href=receipt.json>Receipt</a></body></html>");
 console.log("NX_MARKETING_DB_ACCEPTANCE "+JSON.stringify(receipt));
}
main().catch(()=>{console.error("Database runtime acceptance failed safely; inspect connection and gate without printing secrets.");process.exitCode=1});
