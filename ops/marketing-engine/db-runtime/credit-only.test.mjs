import test from "node:test";
import assert from "node:assert/strict";
import {createCreditOnlyStore,executeFiniteBatch,JOB_IDS} from "./credit-only.mjs";
const key="sk-"+"synthetic-test-only-credential";
const result={id:"resp_fixture",model:"gpt-6.1-terra",status:"completed",output:[{content:[{type:"output_text",text:JSON.stringify({title:"Explore a traditional framework",draft:"Use it for personal reflection.",cta:"View report details",review_notes:"Check editorial accuracy."})}]}],usage:{input_tokens:400,output_tokens:200}};
function fixture({permitted=true,deny=false,fail=false}={}){
 let requests=0,closed=0,ids=[],finished=[];
 const store={permitted:async()=>permitted,reserve:async id=>{ids.push(id);return deny?{allowed:false,reason:"DUPLICATE_JOB"}:{allowed:true,cents:5,job:{id,channel:"social",locale:"en",topic:"Fixture",brief:"Draft test",landing:"/kundli-matching",offer:"/reports/couple-kundli",facts:["Synthetic"]}}},finish:async(...a)=>finished.push(a),close:async()=>{closed++}};
 const fetcher=async()=>{requests++;return {ok:!fail,json:async()=>result}};
 return {store,fetcher,ids,finished,get requests(){return requests},get closed(){return closed}};
}
test("no permit means no API calls",async()=>{const f=fixture({permitted:false});await assert.rejects(()=>executeFiniteBatch({store:f.store,apiKey:key,fetcher:f.fetcher}),/permit/);assert.equal(f.requests,0);assert.equal(f.ids.length,0)});
test("finite success is exactly two distinct jobs then close",async()=>{const f=fixture();const r=await executeFiniteBatch({store:f.store,apiKey:key,fetcher:f.fetcher});assert.deepEqual(f.ids,JOB_IDS);assert.equal(f.requests,2);assert.equal(f.closed,1);assert.equal(r.length,2);assert.equal(f.finished.filter(a=>a[1]==="completed").length,2)});
test("database denial stops batch before API and closes permit",async()=>{const f=fixture({deny:true});const r=await executeFiniteBatch({store:f.store,apiKey:key,fetcher:f.fetcher});assert.equal(r[0].status,"BLOCKED");assert.equal(f.requests,0);assert.equal(f.closed,1);assert.equal(f.ids.length,1)});
test("provider error retains unknown and stops",async()=>{const f=fixture({fail:true});const r=await executeFiniteBatch({store:f.store,apiKey:key,fetcher:f.fetcher});assert.equal(r[0].status,"UNRESOLVED");assert.equal(f.requests,1);assert.equal(f.finished[0][1],"unknown");assert.equal(f.closed,1)});
test("exact SHA and bound arguments are required",async()=>{assert.throws(()=>createCreditOnlyStore(async()=>[],"bad"));let params=[];const sql=async(strings,...p)=>{params=p;return [{allowed:false,reason:"DISABLED"}]};const s=createCreditOnlyStore(sql,"a".repeat(40));await assert.rejects(()=>s.reserve("arbitrary-job"));await s.reserve(JOB_IDS[0]);assert.deepEqual(params,[JOB_IDS[0],"a".repeat(40)])});
