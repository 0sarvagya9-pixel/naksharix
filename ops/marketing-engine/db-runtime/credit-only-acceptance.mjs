// Explicit preview invocation only; NOT part of the default Vercel build.
// Database exact-SHA permit is finite and expires; every attempt is reserved first.
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {join,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {neon} from "@neondatabase/serverless";
import {createCreditOnlyStore,executeFiniteBatch,JOB_IDS} from "./credit-only.mjs";
async function main(){
 assert.equal(process.env.VERCEL_ENV,"preview");
 assert.equal(process.env.VERCEL_GIT_COMMIT_REF,"ops/naksharix-marketing-engine-20261130");
 assert.notEqual(process.env.NX_MARKETING_RECURRING_ENABLE,"true");
 const sha=process.env.VERCEL_GIT_COMMIT_SHA;assert.match(sha??"",/^[a-f0-9]{40}$/);
 assert.ok(process.env.DATABASE_URL&&process.env.NAKSHARIX_MARKETING_OPENAI_API_KEY,"Private configuration missing");
 const sql=neon(process.env.DATABASE_URL),store=createCreditOnlyStore(sql,sha);
 const results=await executeFiniteBatch({store,apiKey:process.env.NAKSHARIX_MARKETING_OPENAI_API_KEY});
 const rows=await sql`select job_id,status,reserved_cents,result_json->>'providerResponseId' as provider_response_id,result_json->'usage' as usage,result_json->>'estimatedUsd' as estimated_usd from nx_marketing.credit_ledger where job_id in (${JOB_IDS[0]},${JOB_IDS[1]}) order by job_id`;
 const s=await store.status();const control=await sql`select enabled,remaining_cents,provider_hard_limit_verified,evidence_valid_until,grant_stop_at from nx_marketing.credit_only_control where singleton`;
 assert.equal(s.enabled,false);assert.equal(s.history_intact,true);assert.equal(control[0].enabled,false);assert.equal(control[0].provider_hard_limit_verified,false);assert.ok(Number(s.reserved_cents)<=85);
 const completed=rows.filter(r=>r.status==="completed"&&typeof r.provider_response_id==="string"&&r.provider_response_id.startsWith("resp_"));
 const pass=completed.length===2&&results.length===2&&results.every(r=>r.status==="DRAFT_REQUIRES_REVIEW");
 const receipt={status:pass?"PASS_FINITE_CREDIT_ONLY":"STOPPED_FINITE_CREDIT_ONLY",commit:sha,completed:completed.length,attemptedReservations:rows.length,totalReservedCents:Number(s.reserved_cents),historicalUnknownHeld:true,providerHardLimit:"NOT_VERIFIED",snapshotBalanceCents:Number(control[0].remaining_cents),permitEnabled:false,normalRuntimeEnabled:false,results:rows.map(r=>({jobId:r.job_id,status:r.status,reservedCents:Number(r.reserved_cents),usage:r.usage,estimatedUsd:r.estimated_usd,providerReceiptPresent:typeof r.provider_response_id==="string"&&r.provider_response_id.startsWith("resp_")})),publishing:"NOT_REQUESTED_BY_WORKER"};
 const out=join(dirname(fileURLToPath(import.meta.url)),"../.acceptance-public");await mkdir(out,{recursive:true});
 await writeFile(join(out,"receipt.json"),JSON.stringify(receipt,null,2));await writeFile(join(out,"index.html"),"<!doctype html><html><head><meta name=robots content=noindex,nofollow><title>NAKSHARIX credit-only acceptance</title></head><body><h1>Finite credit-only acceptance</h1><p>"+receipt.status+"</p><a href=receipt.json>Receipt</a></body></html>");
 console.log("NX_FINITE_CREDIT_RECEIPT "+JSON.stringify(receipt));
}
main().catch(()=>{console.error("Finite credit-only acceptance stopped safely. Inspect private permit and reservations.");process.exitCode=1});
