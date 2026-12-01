import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,readFile,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {validateJob,validateGrant,reserve,requestFor,parseDraft,parseImage,runJob} from "./engine.mjs";
import {historicalLedger} from "./credit-history.mjs";
const now=new Date("2026-11-30T12:00:00Z");
const grant={enabled:true,cycleId:"cycle-nov-2026",verifiedAt:"2026-11-30T11:00:00Z",expiresAt:"2026-12-02T00:00:00Z",remainingCents:1000,approvedCycleCapCents:1000,approvedDailyCapCents:100,sameLinkedOrganization:true,autoRechargeOff:true,noPaidBillingOrBalance:true,hardSpendLimitConfigured:true,currentPricingVerified:true};
const job={id:"qa-one",channel:"seo",locale:"en",topic:"Kundli education",brief:"Educational draft",landing:"/free-kundli",offer:"/reports/premium-kundli",facts:["Test fixture"]};

const recurrentNow=new Date("2026-12-02T03:00:00Z");
const recurrentGrant={...grant,verifiedAt:"2026-12-02T02:00:00Z",expiresAt:"2026-12-04T00:00:00Z"};
async function seedSynthetic(dir){const ledger=historicalLedger().map(e=>e.status==="unknown"?{...e,status:"reconciled",reconciliation:{kind:"provider-billing-receipt",reference:"synthetic-test-receipt",checkedAt:"2026-12-02T02:00:00Z"}}:e);await writeFile(join(dir,"ledger.json"),JSON.stringify(ledger));}
const key="sk-"+"synthetic-test-only-credential";
const good={status:"completed",output:[{content:[{type:"output_text",text:JSON.stringify({title:"Learn about birth charts",draft:"Explore the traditional framework.",cta:"View report details",review_notes:"Verify editorial accuracy."})}]}],usage:{input_tokens:400,output_tokens:200}};
test("safe campaign validates",()=>assert.equal(validateJob(job).landing,"https://www.naksharix.com/free-kundli"));
test("reject foreign URL and sensitive inputs",()=>{assert.throws(()=>validateJob({...job,offer:"https://other.example/reports"}));assert.throws(()=>validateJob({...job,brief:"contact customer@example.com"}));assert.throws(()=>validateJob({...job,brief:key}));});
test("disabled, stale, expired or paid-capable grants fail closed",()=>{for(const g of [{...grant,enabled:false},{...grant,verifiedAt:"2026-11-29T00:00:00Z"},{...grant,expiresAt:"2026-11-29T00:00:00Z"},{...grant,noPaidBillingOrBalance:false},{...grant,autoRechargeOff:false},{...grant,sameLinkedOrganization:false},{...grant,hardSpendLimitConfigured:false}])assert.throws(()=>validateGrant(g,now));});
test("cost reserve, caps, duplicate and unknown requests",()=>{const e=reserve(job,grant,[],now);assert.equal(e.reservedCents,5);assert.throws(()=>reserve(job,grant,[{...e,status:"completed"}],now));assert.throws(()=>reserve({...job,id:"qa-two"},grant,[e],now));assert.throws(()=>reserve(job,{...grant,remainingCents:4},[],now));assert.throws(()=>reserve(job,{...grant,approvedDailyCapCents:4},[],now));assert.equal(reserve({...job,channel:"image"},grant,[],now).reservedCents,25);});
test("fixed API model and bounded requests with no tools",()=>{const t=requestFor(job);assert.equal(t.path,"/v1/responses");assert.equal(t.body.store,false);assert.equal(t.body.max_output_tokens,2048);assert.equal(t.body.tools,undefined);const i=requestFor({...job,channel:"image"});assert.equal(i.path,"/v1/images/generations");assert.equal(i.body.n,1);assert.equal(i.body.quality,"low");});
test("valid draft and unsafe/refused output rejection",()=>{assert.equal(parseDraft(good,job).status,"DRAFT_REQUIRES_REVIEW");assert.throws(()=>parseDraft({...good,status:"incomplete"},job));assert.throws(()=>parseDraft({status:"completed",output:[{content:[{type:"refusal"}]}]},job));for(const draft of ["guaranteed success","https://example.com","₹999",key])assert.throws(()=>parseDraft({...good,output:[{content:[{type:"output_text",text:JSON.stringify({title:"ok",draft,cta:"Read",review_notes:"review"})}]}]},job));});
test("image header checked",()=>{const b=Buffer.alloc(25);Buffer.from([137,80,78,71,13,10,26,10]).copy(b);b.writeUInt32BE(1024,16);b.writeUInt32BE(1024,20);assert.equal(parseImage({data:[{b64_json:b.toString("base64")}]}).length,25);assert.throws(()=>parseImage({data:[{b64_json:"invalid"}]}));});
test("mocked execution persists draft and ledger; duplicate never calls provider",async()=>{const d=await mkdtemp(join(tmpdir(),"nx-marketing-"));let calls=0;const fake=async(url,opts)=>{calls++;assert.equal(url,"https://api.openai.com/v1/responses");assert.equal(opts.redirect,"error");return {ok:true,json:async()=>good};};try{await seedSynthetic(d);const out=await runJob({job,grant:recurrentGrant,dir:d,apiKey:key,fetcher:fake,now:recurrentNow});const draft=JSON.parse(await readFile(join(d,out.id+".json"),"utf8"));assert.equal(draft.status,"DRAFT_REQUIRES_REVIEW");assert.equal(draft.usage.input_tokens,400);assert.ok(!(await readFile(join(d,"ledger.json"),"utf8")).includes(key));await assert.rejects(()=>runJob({job,grant:recurrentGrant,dir:d,apiKey:key,fetcher:fake,now:recurrentNow}));assert.equal(calls,1);}finally{await rm(d,{recursive:true,force:true});}});
test("HTTP failure locks reserve without leaking raw response and forbids another job",async()=>{const d=await mkdtemp(join(tmpdir(),"nx-marketing-"));let calls=0;const fake=async()=>{calls++;return {ok:false,status:429,json:async()=>{throw Error("should not read");}};};try{await seedSynthetic(d);await assert.rejects(()=>runJob({job,grant:recurrentGrant,dir:d,apiKey:key,fetcher:fake,now:recurrentNow}),/OpenAI HTTP 429/);const l=JSON.parse(await readFile(join(d,"ledger.json"),"utf8"));assert.equal(l.at(-1).status,"unknown");await assert.rejects(()=>runJob({job:{...job,id:"qa-two"},grant:recurrentGrant,dir:d,apiKey:key,fetcher:fake,now:recurrentNow}),/Unreconciled/);assert.equal(calls,1);}finally{await rm(d,{recursive:true,force:true});}});
test("missing approval makes zero network calls",async()=>{const d=await mkdtemp(join(tmpdir(),"nx-marketing-"));let calls=0;try{await assert.rejects(()=>runJob({job,grant:{...grant,enabled:false},dir:d,apiKey:key,fetcher:async()=>{calls++;},now}));assert.equal(calls,0);}finally{await rm(d,{recursive:true,force:true});}});

const single={...grant,mode:"owner-approved-one-shot-credit-test",ownerApprovedOneShot:true,hardSpendLimitConfigured:false,approvedDailyCapCents:5,approvedCycleCapCents:5,allowedJobId:"seo-numerology-en",observedBilling:"FREE_TRIAL_ADD_PAYMENT_DETAILS"};
const singleJob={...job,id:"seo-numerology-en"};
test("single credit acceptance limited to one exact SEO job and five-cent reserve",()=>{
  const e=reserve(singleJob,single,[],now);
  assert.equal(e.reservedCents,5);
  assert.throws(()=>reserve(job,single,[],now));
  assert.throws(()=>reserve({...singleJob,channel:"image"},single,[],now));
  assert.throws(()=>reserve(singleJob,single,[{...e,status:"completed"}],now));
  assert.throws(()=>validateGrant({...single,approvedDailyCapCents:6},now));
  assert.throws(()=>validateGrant({...single,noPaidBillingOrBalance:false},now));
  assert.throws(()=>validateGrant({...single,verifiedAt:"2026-11-29T00:00:00Z"},now));
  assert.throws(()=>validateGrant({...single,mode:"recurring"},now));
});
test("one-shot actual-shape response records provider id and limits inference, duplicate stops before network",async()=>{
  const d=await mkdtemp(join(tmpdir(),"nx-credit-one-shot-"));let calls=0;
  const actualShape={...good,id:"resp_test_fixture",model:"gpt-6.1-terra"};
  try{
    const fake=async(url,opts)=>{calls++;const b=JSON.parse(opts.body);assert.equal(b.max_output_tokens,768);assert.equal(b.service_tier,"default");assert.equal(b.tools,undefined);assert.equal(b.store,false);return {ok:true,json:async()=>actualShape};};
    const out=await runJob({job:singleJob,grant:single,dir:d,apiKey:key,fetcher:fake,now});
    const result=JSON.parse(await readFile(join(d,out.id+".json"),"utf8"));
    assert.equal(result.providerResponseId,"resp_test_fixture");
    await assert.rejects(()=>runJob({job:singleJob,grant:single,dir:d,apiKey:key,fetcher:fake,now}));
    assert.equal(calls,1);
  }finally{await rm(d,{recursive:true,force:true});}
});
test("one-shot incomplete usage fails closed and retains reservation",async()=>{
  const d=await mkdtemp(join(tmpdir(),"nx-credit-fail-"));
  try{
    await assert.rejects(()=>runJob({job:singleJob,grant:single,dir:d,apiKey:key,fetcher:async()=>({ok:true,json:async()=>({...good,id:"resp_test_fixture",model:"gpt-6.1-terra",usage:{input_tokens:400,output_tokens:769}})}),now}));
    const ledger=JSON.parse(await readFile(join(d,"ledger.json"),"utf8"));assert.equal(ledger[0].status,"unknown");
  }finally{await rm(d,{recursive:true,force:true});}
});

const batchIds=["social-love-horoscope","seo-hindi-kundli","aeo-dasha-education","email-report-discovery","video-numerology-explainer","partnership-wedding-editorial","conversion-yearly-report","analytics-priority-review","creative-kundli-editorial"];
const batchGrant={...grant,mode:"owner-approved-credit-batch",ownerApprovedBatch:true,hardSpendLimitConfigured:false,approvedDailyCapCents:70,approvedCycleCapCents:70,observedBilling:"FREE_TRIAL_ADD_PAYMENT_DETAILS",allowedJobIds:batchIds};
test("bounded batch explicitly excludes completed SEO job and rejects unverified recurring use",()=>{
  assert.equal(reserve({...job,id:batchIds[0]},batchGrant,[],now).reservedCents,5);
  assert.equal(reserve({...job,id:batchIds[8],channel:"image"},batchGrant,[],now).reservedCents,25);
  assert.throws(()=>reserve({...job,id:"seo-numerology-en"},batchGrant,[],now));
  assert.throws(()=>validateGrant({...batchGrant,approvedCycleCapCents:71},now));
  assert.throws(()=>validateGrant({...batchGrant,ownerApprovedBatch:false},now));
  assert.throws(()=>validateGrant({...batchGrant,noPaidBillingOrBalance:false},now));
  assert.throws(()=>validateGrant({...batchGrant,mode:"recurring"},now));
});
test("batch records one live-shaped text receipt; repeat and failure block extra calls",async()=>{
  const d=await mkdtemp(join(tmpdir(),"nx-credit-batch-"));let calls=0;
  try{
    const fake=async(url,opts)=>{calls++;assert.equal(JSON.parse(opts.body).max_output_tokens,1024);return {ok:true,json:async()=>({...good,id:"resp_batch_fixture",model:"gpt-6.1-terra"})};};
    const j={...job,id:batchIds[0]};
    const r=await runJob({job:j,grant:batchGrant,dir:d,apiKey:key,fetcher:fake,now});
    assert.equal(r.reservedCents,5);
    await assert.rejects(()=>runJob({job:j,grant:batchGrant,dir:d,apiKey:key,fetcher:fake,now}));
    assert.equal(calls,1);
  }finally{await rm(d,{recursive:true,force:true});}
});

const continuationIds=["partnership-wedding-editorial","conversion-yearly-report","analytics-priority-review","video-numerology-explainer-rev1","creative-kundli-editorial"];
const prior=["seo-numerology-en","social-love-horoscope","seo-hindi-kundli","aeo-dasha-education","email-report-discovery","video-numerology-explainer"];
const continuationGrant={...grant,mode:"owner-approved-credit-continuation",ownerApprovedContinuation:true,hardSpendLimitConfigured:false,approvedDailyCapCents:75,approvedCycleCapCents:75,observedBilling:"FREE_TRIAL_ADD_PAYMENT_DETAILS",allowedJobIds:continuationIds,priorEvidence:"dpl_CXcjnFdbf7EyUHwAgXkGBpkpDiok"};
const inherited=prior.map((jobId,i)=>({cycleId:grant.cycleId,day:"2026-11-30",jobId,reservedCents:5,status:i===5?"unknown":"completed",inherited:true}));
test("continuation retains prior 30-cent reserve and quarantines original failure",()=>{
  const next={...job,id:continuationIds[0]};
  assert.equal(reserve(next,continuationGrant,inherited,now).reservedCents,5);
  assert.throws(()=>reserve({...job,id:prior[5]},continuationGrant,inherited,now));
  assert.throws(()=>reserve(next,continuationGrant,inherited.slice(0,5),now));
  assert.throws(()=>reserve(next,continuationGrant,inherited.map((e,i)=>i===5?{...e,reservedCents:1}:e),now));
  assert.throws(()=>reserve(next,continuationGrant,[...inherited,{...inherited[0],jobId:continuationIds[1],status:"unknown"}],now));
  assert.throws(()=>validateGrant({...continuationGrant,priorEvidence:"wrong"},now));
  assert.throws(()=>validateGrant({...continuationGrant,mode:"recurring"},now));
});
test("continuation maximum 75 cents includes uncertain old reservation",()=>{
  const done=continuationIds.slice(0,4).map(jobId=>({...inherited[0],jobId,inherited:false,status:"completed"}));
  const next={...job,id:continuationIds[4],channel:"image"};
  assert.equal(reserve(next,continuationGrant,[...inherited,...done],now).reservedCents,25);
  assert.throws(()=>reserve(next,{...continuationGrant,remainingCents:74},[...inherited,...done],now));
});

test("recurring missing state cannot call provider",async()=>{const d=await mkdtemp(join(tmpdir(),"nx-empty-"));let calls=0;try{await assert.rejects(()=>runJob({job,grant:recurrentGrant,dir:d,apiKey:key,fetcher:async()=>{calls++},now:recurrentNow}),/ENOENT/);assert.equal(calls,0);}finally{await rm(d,{recursive:true,force:true});}});
test("unresolved inherited request blocks all recurring API calls",async()=>{const d=await mkdtemp(join(tmpdir(),"nx-unresolved-"));let calls=0;try{await writeFile(join(d,"ledger.json"),JSON.stringify(historicalLedger()));await assert.rejects(()=>runJob({job,grant:recurrentGrant,dir:d,apiKey:key,fetcher:async()=>{calls++},now:recurrentNow}),/Unreconciled/);assert.equal(calls,0);}finally{await rm(d,{recursive:true,force:true});}});
test("retired legacy permit cannot issue a live request",async()=>{const d=await mkdtemp(join(tmpdir(),"nx-retired-"));try{await assert.rejects(()=>runJob({job:singleJob,grant:single,dir:d,apiKey:key,now}),/permits retired/);}finally{await rm(d,{recursive:true,force:true});}});
test("completed historic job cannot replay after a cycle change",async()=>{const d=await mkdtemp(join(tmpdir(),"nx-no-replay-"));let calls=0;try{await seedSynthetic(d);await assert.rejects(()=>runJob({job:{...job,id:"seo-numerology-en"},grant:recurrentGrant,dir:d,apiKey:key,fetcher:async()=>{calls++},now:recurrentNow}),/Historical job already reserved/);assert.equal(calls,0);}finally{await rm(d,{recursive:true,force:true});}});
