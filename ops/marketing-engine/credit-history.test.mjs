import test from "node:test";
import assert from "node:assert/strict";
import {historicalLedger,validateRecurringLedger} from "./credit-history.mjs";
const now=new Date("2026-12-02T03:00:00Z");
test("actual baseline holds 75 cents across 11 requests",()=>assert.deepEqual(validateRecurringLedger(historicalLedger(),now),{entries:11,reservedCents:75,unresolved:["video-numerology-explainer"]}));
test("empty, truncated or tampered ledger rejected",()=>{for(const l of [[],historicalLedger().slice(1),historicalLedger().map((e,i)=>i===0?{...e,reservedCents:25}:e)])assert.throws(()=>validateRecurringLedger(l,now));});
test("prior failed job cannot be relabeled completed",()=>assert.throws(()=>validateRecurringLedger(historicalLedger().map(e=>e.status==="unknown"?{...e,status:"completed"}:e),now)));
test("cross-cycle duplicate and malformed date rejected",()=>{const b=historicalLedger();for(const e of [{...b[0],cycleId:"another-cycle"},{...b[0],jobId:"new-job",day:"2026-11-31"},{...b[0],jobId:"new-job",day:"2026-12-03"}])assert.throws(()=>validateRecurringLedger([...b,e],now));});
test("reconciliation requires evidence and retains reserve",()=>{const b=historicalLedger().map(e=>e.status==="unknown"?{...e,status:"reconciled"}:e);assert.throws(()=>validateRecurringLedger(b,now));const r=b.find(e=>e.status==="reconciled");r.reconciliation={kind:"provider-billing-receipt",reference:"synthetic-test-receipt",checkedAt:"2026-12-02T02:00:00Z"};assert.deepEqual(validateRecurringLedger(b,now),{entries:11,reservedCents:75,unresolved:[]});});
