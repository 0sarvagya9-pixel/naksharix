// Database-backed single-request worker. No automatic publishing. No automatic retries.
import { validateJob, requestFor, parseDraft, POLICY } from "../engine.mjs";
const check=(v,m)=>{if(!v)throw new Error(m)};
export function createStore(sql){
  return {
    async status(){const r=await sql`select * from nx_marketing.runtime_status()`;check(r.length===1,"Runtime status unavailable");return r[0]},
    async reserve(id){const r=await sql`select * from nx_marketing.reserve_job(${id}::text)`;check(r.length===1,"Reservation response missing");return r[0]},
    async finish(id,status,receipt){const r=await sql`select nx_marketing.finish_job(${id}::text,${status}::text,${JSON.stringify(receipt)}::jsonb) as ok`;check(r.length===1&&r[0].ok===true,"Ledger finalization failed");},
    async next(){const r=await sql`select j.job_id from nx_marketing.approved_jobs j where j.active and j.campaign->>'channel'<>'image' and not exists(select 1 from nx_marketing.credit_ledger l where l.job_id=j.job_id) order by j.approved_at,j.job_id limit 1`;return r[0]?.job_id??null;}
  };
}
export async function executeOne({store,jobId,apiKey,fetcher=fetch,enabled=false}){
  check(enabled===true,"Recurring execution is not enabled on this worker");
  check(typeof apiKey==="string"&&apiKey.startsWith("sk-")&&apiKey.length>20,"Server-only API secret missing");
  if(jobId==null)jobId=await store.next();
  if(jobId==null)return {status:"NO_APPROVED_JOB"};
  check(typeof jobId==="string"&&/^[a-z0-9][a-z0-9-]{2,64}$/.test(jobId),"Invalid job ID");
  const reservation=await store.reserve(jobId);
  if(reservation.allowed!==true)return {status:"BLOCKED",reason:String(reservation.reason)};
  try{
    const job=validateJob(reservation.job);
    check(job.id===jobId&&job.channel!=="image"&&Number(reservation.cents)===5,"Reservation or campaign mismatch");
    const req=requestFor(job);check(req.path==="/v1/responses","Unsupported request path");
    req.body.max_output_tokens=1024;req.body.service_tier="default";req.body.reasoning={effort:"none"};
    check(Buffer.byteLength(JSON.stringify(req.body))<=POLICY.maxTextBytes,"Request envelope exceeded");
    const resp=await fetcher("https://api.openai.com"+req.path,{method:"POST",redirect:"error",headers:{"Authorization":"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify(req.body),signal:AbortSignal.timeout(90000)});
    check(resp.ok,"Provider request failed");
    const raw=await resp.json(),u=raw.usage;
    check(raw.model===POLICY.textModel&&typeof raw.id==="string"&&/^resp_[A-Za-z0-9_-]+$/.test(raw.id),"Unverified provider receipt");
    check(Number.isSafeInteger(u?.input_tokens)&&u.input_tokens>=0&&Number.isSafeInteger(u?.output_tokens)&&u.output_tokens>=0&&u.output_tokens<=1024,"Unverified token usage");
    const estimatedUsd=(u.input_tokens+5*u.output_tokens)/1e6;
    check(estimatedUsd<=Number(reservation.cents)/100,"Usage outside reservation");
    const draft=parseDraft(raw,job);
    await store.finish(jobId,"completed",{...draft,providerResponseId:raw.id,model:raw.model,usage:{input_tokens:u.input_tokens,output_tokens:u.output_tokens},estimatedUsd});
    return {status:"DRAFT_REQUIRES_REVIEW",jobId,reservedCents:Number(reservation.cents)};
  }catch{
    // Unknown costs retain the full reservation. If the database is unavailable,
    // its still-reserved row continues to block further jobs. Never retry.
    try{await store.finish(jobId,"unknown",{reason:"PROVIDER_OR_OUTPUT_UNVERIFIED"});}catch{}
    return {status:"UNRESOLVED",jobId};
  }
}
