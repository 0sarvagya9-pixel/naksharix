import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {checkEncryptedRecovery} from "./ops/check-encrypted-recovery.mjs";
const read=f=>readFileSync(f,"utf8");
const time=Date.parse("2026-11-10T11:00:00Z");
const good={configured:true,operational:true,encrypted:true,restoreVerified:true,
  retentionDays:7,lastSuccessfulAt:new Date(time-2*3600000).toISOString()};
const respond=(status,data)=>async()=>({status,json:async()=>({data})});
assert.equal((await checkEncryptedRecovery(respond(200,good),time)).passed,true);
const failures=[
  ["missing receipt",respond(503,{operational:false,reason:"fresh_verified_receipt_missing"}),"FRESH_VERIFIED_RECEIPT_MISSING"],
  ["missing protected setup",respond(503,{operational:false,reason:"protected_setup_missing"}),"PROTECTED_SETUP_MISSING"],
  ["status unavailable",respond(503,{operational:false,reason:"backup_status_unavailable"}),"BACKUP_STATUS_UNAVAILABLE"],
  ["unknown provider body",respond(503,{operational:false,reason:"private diagnostic details"}),"STATUS_503"],
  ["unexpected success on failure status",respond(503,good),"STATUS_503"],
  ["unreadable service error",async()=>({status:503,json:async()=>{throw Error("not JSON");}}),"STATUS_503"],
  ["unverified",respond(200,{...good,restoreVerified:false}),"UNVERIFIED_BACKUP"],
  ["stale",respond(200,{...good,lastSuccessfulAt:new Date(time-37*3600000).toISOString()}),"STALE_RECEIPT"],
  ["future",respond(200,{...good,lastSuccessfulAt:new Date(time+600000).toISOString()}),"FUTURE_TIMESTAMP"],
  ["malformed",async()=>({status:200,json:async()=>{throw Error("bad");}}),"INVALID_JSON"],
  ["offline",async()=>{throw Error("offline");},"FETCH_UNAVAILABLE"]
];
for(const [label,fetcher,reason] of failures){
  const result=await checkEncryptedRecovery(fetcher,time);
  assert.equal(result.passed,false,label);assert.equal(result.reason,reason,label);
}
const watcher=read(".github/workflows/encrypted-recovery-watch.yml");
const manual=read(".github/workflows/free-encrypted-db-backup.yml");
assert.ok(watcher.includes("cron: '17 6 * * *'")&&watcher.includes("check-encrypted-recovery.mjs"),
  "GitHub must check actual encrypted receipt after production Vercel Cron");
assert.ok(watcher.includes("issues: write")&&watcher.includes("gh issue create")&&watcher.includes("gh issue close"),
  "Watch must surface missing backup without claiming success");
assert.ok(manual.includes("workflow_dispatch:")&&!manual.includes("  schedule:"),
  "Independent GitHub encrypted export stays manual until required protected secrets are provisioned");
const fixtureCount=failures.length+1;
console.log(`NAKSHARIX_RECOVERY_WATCH_FIXTURES=${fixtureCount}/${fixtureCount}_PASS;CANNOT_FAKE_SUCCESS=PASS`);
