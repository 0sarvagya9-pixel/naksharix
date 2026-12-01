// Manual exact-SHA credit batch; never schedule or retry this build automatically.
// Prior SEO job was completed in deployment dpl_27zsPKBH9T1UD5NdqBB4AFqPqBr7.
import {readFile,mkdtemp,mkdir,writeFile,rm,copyFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";
import {runJob,validateGrant,validateJob} from "./engine.mjs";
const root=dirname(fileURLToPath(import.meta.url)),out=join(root,".acceptance-public");
const ids=["partnership-wedding-editorial","conversion-yearly-report","analytics-priority-review","video-numerology-explainer-rev1","creative-kundli-editorial"];
const prior=["seo-numerology-en","social-love-horoscope","seo-hindi-kundli","aeo-dasha-education","email-report-discovery","video-numerology-explainer"];
const priorReceipt="https://naksharix-a58igg27x-0sarvagya9-pixels-projects.vercel.app/receipt.json";
const previousDrafts="https://naksharix-a58igg27x-0sarvagya9-pixels-projects.vercel.app/";

const escape=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function safeError(e){const s=String(e?.message??"");return /^(OpenAI HTTP \d{3}|Request or output not verified|API execution disabled|Credit safeguards not confirmed|Grant evidence stale|Bounded batch|Bounded continuation|Batch scope|Server-only API secret missing|Incomplete or refused response|Model refused|No bounded structured output|Invalid response shape|Invalid or sensitive text field|Draft contains unverified claim|Invalid image payload|Wrong image output|Image usage evidence missing|Actual provider receipt)/.test(s)?s.split("\n")[0].slice(0,180):"Validation or execution failed";}
async function main(){
  assert.equal(process.env.VERCEL_ENV,"preview");
  assert.equal(process.env.VERCEL_GIT_COMMIT_REF,"ops/naksharix-marketing-engine-20261130");
  const permit=process.env.NX_MARKETING_LIVE_ACCEPTANCE_SHA;
  assert.ok(/^[a-f0-9]{40}$/.test(permit??""));
  assert.equal(process.env.VERCEL_GIT_COMMIT_SHA,permit);
  // Owner's latest instruction permits using remaining promotional credits.
  // Still use recent screenshot, no paid fallback and a conservative reserve.
  // Do not infer an actual current balance or provider hard cap.
  const grant={enabled:true,mode:"owner-approved-credit-continuation",ownerApprovedContinuation:true,
    cycleId:"promotional-grant-20261204",verifiedAt:"2026-11-30T13:21:03Z",
    expiresAt:"2026-12-04T00:00:00Z",remainingCents:2200,approvedDailyCapCents:75,approvedCycleCapCents:75,
    sameLinkedOrganization:true,autoRechargeOff:true,noPaidBillingOrBalance:true,currentPricingVerified:true,
    hardSpendLimitConfigured:false,observedBilling:"FREE_TRIAL_ADD_PAYMENT_DETAILS",allowedJobIds:ids,priorEvidence:"dpl_CXcjnFdbf7EyUHwAgXkGBpkpDiok"};
  validateGrant(grant,new Date());
  const queue=JSON.parse(await readFile(join(root,"campaigns.json"),"utf8")).jobs.map(validateJob);
  assert.equal(queue.length,10);
  const jobs=ids.map(id=>{
    if(id==="video-numerology-explainer-rev1"){
      const original=queue.find(x=>x.id==="video-numerology-explainer");
      return validateJob({...original,id,brief:"Create a distinct short educational 30-second Reel script about a nine-cell Lo Shu grid, with four concise visual cues, spoken Hinglish lines and one brief call to action. No literal prices, links, contact details, testimonials or certain predictions. Describe it as symbolic reflection. No mention of external channels or publishing.",facts:["Lo Shu is a traditional symbolic framework. Avoid inventing calculations."]});
    }
    const j=queue.find(x=>x.id===id);assert.ok(j);return j;
  });
  // The existing Vercel project has authenticated preview protection enabled.
  // Only editorial drafts and usage receipts go into preview; never secrets or customer data.
  await mkdir(out,{recursive:true});
  const dir=await mkdtemp(join(tmpdir(),"nx-marketing-batch-"));
  const inherited=prior.map((jobId,i)=>({jobId,cycleId:grant.cycleId,day:"2026-12-01",reservedCents:5,status:i===5?"unknown":"completed",inherited:true,at:"2026-12-01T02:00:00Z",evidence:i===0?"dpl_27zsPKBH9T1UD5NdqBB4AFqPqBr7":"dpl_CXcjnFdbf7EyUHwAgXkGBpkpDiok"}));
  await writeFile(join(dir,"ledger.json"),JSON.stringify(inherited),{mode:0o600});
  const summary={status:"IN_PROGRESS",commit:permit,previousCompleted:prior.slice(0,5),previousReceipt:priorReceipt,priorHeldJob:prior[5],priorEstimatedUsd:0.009934,attempted:0,completed:[],failure:null,providerHardLimit:"NOT_VERIFIED",publishing:"DISABLED",snapshotRemainingUsd:22,maximumCombinedLocalReserveUsd:0.75,estimatedTotalUsd:0,unknownCost:true};
  try{
    for(const job of jobs){
      summary.attempted++;
      try{
        const r=await runJob({job,grant,dir,apiKey:process.env.NAKSHARIX_MARKETING_OPENAI_API_KEY});
        const d=JSON.parse(await readFile(join(dir,r.id+".json"),"utf8"));
        assert.equal(d.status,"DRAFT_REQUIRES_REVIEW");
        const u=d.usage;
        assert.ok(u);
        // Standard rates, verified against OpenAI pricing. Uncached upper
        // estimate for text. Images use text input $5/M, image input $8/M,
        // image output $30/M; conservative $8/M input for mixed details.
        const estimate=job.channel==="image"?(u.input_tokens*8+u.output_tokens*30)/1e6:(u.input_tokens*1+u.output_tokens*5)/1e6;
        assert.ok(Number.isFinite(estimate)&&estimate>=0&&estimate<=d.reservedCents/100,"Usage outside reservation");
        const usage={input_tokens:u.input_tokens,output_tokens:u.output_tokens,total_tokens:u.total_tokens};
        const item={jobId:job.id,channel:job.channel,model:d.model,providerResponseId:d.providerResponseId,usage,estimatedUsd:estimate,reservedCents:d.reservedCents,status:d.status};
        if(job.channel==="image"){
          await copyFile(join(dir,d.asset),join(out,job.id+".png"));item.asset=job.id+".png";
        }else{
          await writeFile(join(out,job.id+".json"),JSON.stringify({...d,usage},null,2));
          item.asset=job.id+".json";item.title=d.title;
        }
        summary.estimatedTotalUsd+=estimate;summary.completed.push(item);
        console.log("NX_MARKETING_BATCH_ITEM "+JSON.stringify(item));
      }catch(e){
        summary.failure={jobId:job.id,error:safeError(e)};summary.unknownCost=true;
        console.error("NX_MARKETING_BATCH_STOP "+JSON.stringify(summary.failure));break;
      }
    }
    const ledger=JSON.parse(await readFile(join(dir,"ledger.json"),"utf8").catch(()=>"[]"));
    summary.ledger=ledger.map(x=>({jobId:x.jobId,status:x.status,reservedCents:x.reservedCents}));
    summary.status=summary.completed.length===5?"DRAFT_QUEUE_COMPLETE_PRIOR_COST_HELD":"PARTIAL";
    summary.totalVerifiedDrafts=summary.previousCompleted.length+summary.completed.length;
    summary.estimatedTotalUsd=Number(summary.estimatedTotalUsd.toFixed(8));
    await writeFile(join(out,"receipt.json"),JSON.stringify(summary,null,2));
    await writeFile(join(out,"index.html"),"<!doctype html><html><head><meta charset=utf-8><meta name=robots content=noindex,nofollow><meta name=viewport content='width=device-width, initial-scale=1'><title>Naksharix private marketing draft review</title><style>body{max-width:860px;margin:40px auto;padding:0 20px;font:16px/1.6 system-ui;background:#faf7f0;color:#30272b}h1{color:#782238}li{margin:12px 0}a{color:#782238}</style></head><body><h1>Naksharix marketing draft review</h1><p>Private preview. Not published. Editorial approval required.</p><p>"+escape(summary.status)+" — "+summary.totalVerifiedDrafts+" of 10 draft requirements have usable results. Original failed video job remains reserved.</p><p><a href=\""+previousDrafts+"\">Previously generated drafts</a></p><ul>"+summary.completed.map(x=>"<li><a href='"+escape(x.asset)+"'>"+escape(x.title??x.jobId)+"</a> — "+escape(x.channel)+"</li>").join("")+"</ul><p><a href='receipt.json'>Actual API receipt</a></p>"+(summary.failure?"<p>Stopped: "+escape(summary.failure.error)+"</p>":"")+"</body></html>");
    console.log("NX_MARKETING_BATCH_RECEIPT "+JSON.stringify({status:summary.status,attempted:summary.attempted,completed:summary.completed.length,failure:summary.failure,estimatedTotalUsd:summary.estimatedTotalUsd,unknownCost:summary.unknownCost,ledger:summary.ledger}));
    // Preserve successful drafts for review even if a later provider request fails.
    // The receipt, NOT the deployment READY status, determines qualification.
  }finally{await rm(dir,{recursive:true,force:true});}
}
main().catch(e=>{console.error("NX_MARKETING_BATCH_FAILURE "+safeError(e));process.exitCode=1;});
