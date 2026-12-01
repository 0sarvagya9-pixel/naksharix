// An owner-approved, bounded single live API acceptance. No public API,
// no publishing, no automatic retry. Normal recurring grant gates remain.
import { readFile,mkdtemp,mkdir,writeFile,rm } from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";
import {runJob,validateGrant} from "./engine.mjs";
const root=dirname(fileURLToPath(import.meta.url));
async function main(){
  const out=join(root,".acceptance-public");
  await mkdir(out,{recursive:true});
  await writeFile(join(out,"index.html"),"<!doctype html><meta charset=utf-8><meta name=robots content=noindex,nofollow><title>Private QA build</title><p>Isolated test artifact. No public API or campaign content.</p>");
  const expectedBranch="ops/naksharix-marketing-engine-20261130";
  assert.equal(process.env.VERCEL_ENV,"preview","Only preview allowed");
  assert.equal(process.env.VERCEL_GIT_COMMIT_REF,expectedBranch,"Wrong branch");
  const permit=process.env.NX_MARKETING_LIVE_ACCEPTANCE_SHA;
  assert.ok(typeof permit==="string"&&/^[a-f0-9]{40}$/.test(permit),"Missing one-shot deployment permit");
  assert.equal(process.env.VERCEL_GIT_COMMIT_SHA,permit,"Permit must match exact reviewed SHA");
  // Evidence from owner's actual billing screenshot, captured Nov 30 at 13:21 UTC.
  // Free trial, $22 grant, Add payment details before buying credits, linked
  // subscription, expires Dec 4. No hard budget switch was visible. This is
  // a recent snapshot, NOT a live balance lookup or assertion of provider cap.
  const grant={enabled:true,mode:"owner-approved-one-shot-credit-test",ownerApprovedOneShot:true,
    cycleId:"promotional-grant-20261204",verifiedAt:"2026-11-30T13:21:03Z",
    expiresAt:"2026-12-04T00:00:00Z",remainingCents:2200,approvedCycleCapCents:5,approvedDailyCapCents:5,
    sameLinkedOrganization:true,autoRechargeOff:true,noPaidBillingOrBalance:true,
    hardSpendLimitConfigured:false,currentPricingVerified:true,
    observedBilling:"FREE_TRIAL_ADD_PAYMENT_DETAILS",allowedJobId:"seo-numerology-en"};
  validateGrant(grant,new Date());
  const jobs=JSON.parse(await readFile(join(root,"campaigns.json"),"utf8")).jobs;
  const job=jobs.find(j=>j.id===grant.allowedJobId);
  assert.ok(job);
  const dir=await mkdtemp(join(tmpdir(),"nx-credit-acceptance-"));
  try{
    const result=await runJob({job,grant,dir,apiKey:process.env.NAKSHARIX_MARKETING_OPENAI_API_KEY});
    const receipt=JSON.parse(await readFile(join(dir,result.id+".json"),"utf8"));
    const ledger=JSON.parse(await readFile(join(dir,"ledger.json"),"utf8"));
    assert.equal(ledger.length,1);assert.equal(ledger[0].status,"completed");
    assert.equal(receipt.status,"DRAFT_REQUIRES_REVIEW");assert.equal(receipt.reservedCents,5);
    assert.ok(receipt.providerResponseId);assert.ok(receipt.usage);
    const estimatedUsd=(receipt.usage.input_tokens*1+receipt.usage.output_tokens*5)/1000000;
    assert.ok(estimatedUsd<=0.05,"Estimated usage exceeded reserved envelope");
    console.log("NX_MARKETING_LIVE_RECEIPT "+JSON.stringify({status:"PASS",commit:permit,
      providerResponseId:receipt.providerResponseId,model:receipt.model,jobId:receipt.jobId,
      usage:{input_tokens:receipt.usage.input_tokens,output_tokens:receipt.usage.output_tokens,total_tokens:receipt.usage.total_tokens},
      estimatedUsd,reservedCents:receipt.reservedCents,ledgerStatus:ledger[0].status,providerHardLimit:"NOT_VERIFIED",publishing:"DISABLED",
      draft:{title:receipt.title,draft:receipt.draft,cta:receipt.cta,review_notes:receipt.review_notes}}));
  }finally{await rm(dir,{recursive:true,force:true});}
}
main().catch(e=>{
  const message=typeof e?.message==="string"?e.message:"Acceptance failure";
  // Never print environment variables, stacks or raw provider errors.
  const safe=/^(OpenAI HTTP \d{3}|Request or output not verified|API execution disabled|Credit safeguards not confirmed|Grant evidence stale|One-shot|Only preview|Wrong branch|Missing one-shot|Permit must match|Server-only API secret missing)/.test(message)?message.split("\n")[0].slice(0,220):"Acceptance assertion failed";
  console.error("NX_MARKETING_LIVE_FAILURE "+safe);
  process.exitCode=1;
});
