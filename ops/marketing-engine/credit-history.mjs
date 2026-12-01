// Historical cost reservations reconstructed from three verified Vercel build receipts, 2026-12-01 UTC.
// This records local reservations, not actual provider invoices. No API calls here.
const BASELINE=Object.freeze([
  {
    "cycleId": "promotional-grant-20261204",
    "day": "2026-12-01",
    "jobId": "seo-numerology-en",
    "reservedCents": 5,
    "status": "completed",
    "evidence": "dpl_27zsPKBH9T1UD5NdqBB4AFqPqBr7"
  },
  {
    "cycleId": "promotional-grant-20261204",
    "day": "2026-12-01",
    "jobId": "social-love-horoscope",
    "reservedCents": 5,
    "status": "completed",
    "evidence": "dpl_CXcjnFdbf7EyUHwAgXkGBpkpDiok"
  },
  {
    "cycleId": "promotional-grant-20261204",
    "day": "2026-12-01",
    "jobId": "seo-hindi-kundli",
    "reservedCents": 5,
    "status": "completed",
    "evidence": "dpl_CXcjnFdbf7EyUHwAgXkGBpkpDiok"
  },
  {
    "cycleId": "promotional-grant-20261204",
    "day": "2026-12-01",
    "jobId": "aeo-dasha-education",
    "reservedCents": 5,
    "status": "completed",
    "evidence": "dpl_CXcjnFdbf7EyUHwAgXkGBpkpDiok"
  },
  {
    "cycleId": "promotional-grant-20261204",
    "day": "2026-12-01",
    "jobId": "email-report-discovery",
    "reservedCents": 5,
    "status": "completed",
    "evidence": "dpl_CXcjnFdbf7EyUHwAgXkGBpkpDiok"
  },
  {
    "cycleId": "promotional-grant-20261204",
    "day": "2026-12-01",
    "jobId": "video-numerology-explainer",
    "reservedCents": 5,
    "status": "unknown",
    "evidence": "dpl_CXcjnFdbf7EyUHwAgXkGBpkpDiok"
  },
  {
    "cycleId": "promotional-grant-20261204",
    "day": "2026-12-01",
    "jobId": "partnership-wedding-editorial",
    "reservedCents": 5,
    "status": "completed",
    "evidence": "dpl_EazJM1f6pbAgHBTmnuxPweuMRt4j"
  },
  {
    "cycleId": "promotional-grant-20261204",
    "day": "2026-12-01",
    "jobId": "conversion-yearly-report",
    "reservedCents": 5,
    "status": "completed",
    "evidence": "dpl_EazJM1f6pbAgHBTmnuxPweuMRt4j"
  },
  {
    "cycleId": "promotional-grant-20261204",
    "day": "2026-12-01",
    "jobId": "analytics-priority-review",
    "reservedCents": 5,
    "status": "completed",
    "evidence": "dpl_EazJM1f6pbAgHBTmnuxPweuMRt4j"
  },
  {
    "cycleId": "promotional-grant-20261204",
    "day": "2026-12-01",
    "jobId": "video-numerology-explainer-rev1",
    "reservedCents": 5,
    "status": "completed",
    "evidence": "dpl_EazJM1f6pbAgHBTmnuxPweuMRt4j"
  },
  {
    "cycleId": "promotional-grant-20261204",
    "day": "2026-12-01",
    "jobId": "creative-kundli-editorial",
    "reservedCents": 25,
    "status": "completed",
    "evidence": "dpl_EazJM1f6pbAgHBTmnuxPweuMRt4j"
  }
].map(Object.freeze));
const fail=(ok,msg)=>{if(!ok)throw Error(msg);};
export function historicalLedger(){return BASELINE.map(row=>({...row}));}
export function validateRecurringLedger(ledger,now=new Date()){
  fail(Array.isArray(ledger)&&ledger.length>=BASELINE.length,"Persistent history missing; do not reset the ledger");
  fail(Number.isFinite(now.getTime()),"Invalid audit clock");
  const seen=new Map(),day=now.toISOString().slice(0,10);
  for(const e of ledger){
    fail(e&&typeof e==="object"&&typeof e.jobId==="string"&&/^[a-z0-9][a-z0-9-]{2,64}$/.test(e.jobId)&&typeof e.cycleId==="string"&&/^[a-zA-Z0-9-]{5,80}$/.test(e.cycleId)&&typeof e.day==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(e.day)&&e.day<=day&&Number.isFinite(Date.parse(e.day+"T00:00:00Z"))&&new Date(e.day+"T00:00:00Z").toISOString().slice(0,10)===e.day&&[5,25].includes(e.reservedCents)&&["reserved","unknown","completed","reconciled"].includes(e.status),"Malformed persistent ledger entry");
    fail(!seen.has(e.jobId),"Duplicate historical job; reconciliation required");
    if(e.status==="reconciled"){
      const r=e.reconciliation;
      fail(r&&r.kind==="provider-billing-receipt"&&typeof r.reference==="string"&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{7,127}$/.test(r.reference)&&Number.isFinite(Date.parse(r.checkedAt))&&Date.parse(r.checkedAt)>=Date.parse(e.day+"T00:00:00Z")&&Date.parse(r.checkedAt)<=now.getTime(),"Provider reconciliation evidence required");
    }
    seen.set(e.jobId,e);
  }
  for(const b of BASELINE){
    const e=seen.get(b.jobId);
    fail(e&&e.cycleId===b.cycleId&&e.day===b.day&&e.reservedCents===b.reservedCents&&e.evidence===b.evidence,"Historical receipt lost or modified: "+b.jobId);
    fail(b.status==="completed"?e.status==="completed":["unknown","reconciled"].includes(e.status),"Historical request status cannot be overwritten: "+b.jobId);
  }
  return {entries:ledger.length,reservedCents:ledger.reduce((sum,e)=>sum+e.reservedCents,0),unresolved:ledger.filter(e=>e.status==="unknown"||e.status==="reserved").map(e=>e.jobId)};
}
