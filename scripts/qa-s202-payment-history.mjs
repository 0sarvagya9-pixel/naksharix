// Exercise the actual server page against an isolated in-memory Prisma transport.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const require = createRequire(import.meta.url);
function load(file, mocks={}) {
  const source = readFileSync(file,"utf8");
  const js=ts.transpileModule(source,{compilerOptions:{
    module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,
    jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true
  }}).outputText;
  const mod={exports:{}};
  new Function("require","module","exports",js)(
    name=>Object.hasOwn(mocks,name)?mocks[name]:require(name),mod,mod.exports);
  return mod.exports;
}
class MissingTable extends Error { constructor(){super("isolated missing table");this.code="P2021";} }
const notices=load("lib/puja/customer-notices.ts");
const now=Date.now(), future=new Date(now+864000000);
const booking={id:"booking-a",userId:"owner-a",topicId:"topic-a",status:"SCHEDULED",
  partnerId:"partner-a",scheduledAt:future,preferredDate:future,city:"Test city",quotedPricePaise:110000,evidenceUrl:null};
const p=(status,bookingId="booking-a",userId="owner-a",offset=0)=>({
  id:status+"-"+bookingId+"-"+userId+"-"+offset,userId,purpose:"PUJA_BOOKING",status,
  metadata:{pujaBookingId:bookingId},createdAt:new Date(now+offset)
});
let cases=0;
async function exercise({payments=[],rows=[booking],missing=false}={}) {
  let calls=0;
  const prisma={
    pujaBookingRequest:{findMany:async q=>{assert.equal(q.where.userId,"owner-a");return rows;}},
    payment:{findMany:async q=>{
      calls++;
      assert.equal(q.where.userId,"owner-a");
      assert.equal(q.where.purpose,"PUJA_BOOKING");
      assert.equal(q.take,undefined,"account-wide cap can hide a historical settlement");
      assert.deepEqual(q.where.OR,rows.map(r=>({metadata:{path:["pujaBookingId"],equals:r.id}})));
      assert.deepEqual(q.select,{status:true,createdAt:true,metadata:true});
      if(missing)throw new MissingTable();
      const ids=new Set(q.where.OR.map(x=>x.metadata.equals));
      return payments.filter(x=>x.userId===q.where.userId&&x.purpose===q.where.purpose&&ids.has(x.metadata.pujaBookingId))
        .sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime())
        .map(({status,createdAt,metadata})=>({status,createdAt,metadata}));
    }},
    pujaPartner:{findMany:async()=>[{id:"partner-a"}]}
  };
  const mod=load("app/puja-bookings/page.tsx",{
    "next/link":({children,href})=>React.createElement("a",{href},children),
    "@prisma/client":{Prisma:{PrismaClientKnownRequestError:MissingTable}},
    "@/lib/db":{prisma},
    "@/lib/auth/jwt":{getCurrentUser:async()=>({id:"owner-a"})},
    "@/lib/puja/service-catalogue":{findPujaTopic:()=>({name:"Fixture Puja"}),findKumbhEvent:()=>null,kumbhEventVisible:()=>true,kumbhEventScheduleMatches:()=>true},
    "@/lib/puja/launch-readiness":{getPujaLaunchState:async()=>({enabled:true,offers:{"topic-a":{pricePaise:110000}}}),partnerSupportsTopic:()=>true},
    "@/lib/puja/customer-notices":notices,
    "@/lib/puja/request-readiness":{getPujaRequestState:async()=>({enabled:true})},
    "@/components/razorpay-checkout-button":{RazorpayCheckoutButton:()=>React.createElement("button",{"data-test-checkout":"true"},"Checkout fixture")}
  });
  const html=renderToStaticMarkup(await mod.default());
  assert.equal(calls,rows.length?1:0);
  cases++;
  return html;
}
const checkout=html=>html.includes('data-test-checkout="true"');
assert.equal(checkout(await exercise()),true);
const unrelated=Array.from({length:130},(_,i)=>p("FAILED","other-"+i,"owner-a",i+1));
for(const status of ["PAID","REFUNDED","ADMIN_BYPASS","FREE"]){
  const html=await exercise({payments:[p(status,"booking-a","owner-a",-999999999),p("FAILED"),...unrelated]});
  assert.equal(checkout(html),false,"older settlement "+status+" must block a new checkout");
  assert.ok(html.includes("Razorpay payment: "+status),"display the retained settlement");
}
assert.equal(checkout(await exercise({payments:[p("PAID","booking-a","other-owner"),p("PAID","other-booking")]})),true);
assert.equal(checkout(await exercise({payments:[p("PENDING","booking-a","owner-a",-90000000)]})),false);
const missing=await exercise({missing:true});
assert.equal(checkout(missing),false);
assert.ok(missing.includes("History unavailable"));
assert.ok(!missing.includes("NOT CHARGED"));
assert.equal(checkout(await exercise({rows:[]})),false);
console.log("S2-02 payment history actual page: "+cases+" isolated cases PASS");
