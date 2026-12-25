import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module,{createRequire} from "node:module";
import {randomUUID} from "node:crypto";
const db=new URL(process.env.DATABASE_URL||"postgresql://invalid/invalid");
assert.equal(process.env.CI,"true");
assert.ok(["postgresql:","postgres:"].includes(db.protocol)&&["localhost","127.0.0.1"].includes(db.hostname)&&db.port==="5432"&&db.pathname==="/naksharix"&&db.username==="postgres","DISPOSABLE_DB_ONLY");
assert.equal(process.env.EMAIL_PROVIDER,"disabled");assert.notEqual(process.env.VERCEL_ENV,"production");
process.env.NODE_ENV="test";globalThis.fetch=async()=>{throw Error("EXTERNAL_NETWORK_FORBIDDEN");};
const require=createRequire(import.meta.url),ts=require("typescript");
let identity=null,mailReady=true,paymentReady=true,notices=0;
const env={PUJA_BOOKINGS_ENABLED:"false",PUJA_PAYMENTS_ENABLED:"false",PUJA_REQUEST_INTAKE_ENABLED:"false",ADMIN_EMAIL:"synthetic@example.invalid"};
const originalLoad=Module._load,originalResolve=Module._resolveFilename;
Module._resolveFilename=function(name,...args){return originalResolve.call(this,name.startsWith("@/")?path.resolve(name.slice(2)):name,...args);};
Module._load=function(name,...args){
 if(name==="server-only")return {};
 if(name==="@/lib/env")return {env};
 if(name==="@/lib/auth/jwt")return {getCurrentUser:async()=>identity};
 if(name==="@/lib/email/email-service")return {getEmailReadiness:()=>({emailEnabled:mailReady})};
 if(name==="@/lib/payments/readiness")return {getRazorpayReadiness:()=>({enabled:paymentReady})};
 if(name==="@/lib/puja/request-notifications")return {notifyPujaRequestCreated:async()=>{notices++;return {customer:"unavailable",admin:"unavailable"}}};
 if(name==="@/lib/security/rate-limit")return {getRequestIp:()=>"synthetic",rateLimitResponse:()=>null};
 return originalLoad.call(this,name,...args);
};
require.extensions[".ts"]=function(module,file){module._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);};
const {prisma}=require("@/lib/db"),{getPujaLaunchState,partnerSupportsTopic}=require("@/lib/puja/launch-readiness"),{getPujaRequestState}=require("@/lib/puja/request-readiness"),{pujaTopics,requestableKumbhEvents}=require("@/lib/puja/service-catalogue"),{PUJA_PLATFORM_FEE_PAISE}=require("@/lib/puja/fee-terms"),bookingApi=require("@/app/api/puja/bookings/route");
const run=randomUUID(),ids=[],partners=[],offers=[];let checks=0;
function check(v,m){assert.ok(v,m);checks++;}
async function account(label){const u=await prisma.user.create({data:{name:"Synthetic Puja launch QA",email:run+"-"+label+"@example.invalid",emailVerified:new Date(),role:"USER"}});ids.push(u.id);return u;}
async function addPartner(traditions,evidenceUrl,reviewStatus="VERIFIED"){const p=await prisma.pujaPartner.create({data:{name:"Synthetic QA partner",region:"Delhi",traditions,evidenceUrl,reviewStatus,reviewedAt:new Date()}});partners.push(p.id);return p;}
function post(input){return bookingApi.POST(new Request("http://localhost:3000/isolated",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input)}));}
async function expect(response,status){assert.equal(response.status,status,await response.clone().text());checks++;return (await response.json()).data;}
try{
 // This workflow starts with a fresh disposable schema; no production rows.
 assert.equal(await prisma.pujaOffering.count(),0);assert.equal(await prisma.pujaPartner.count(),0);
 check(pujaTopics.length===94,"actual source inventory");
 const owner=await account("owner"),other=await account("other"),topic=pujaTopics[0].id;
 for(const t of pujaTopics){await prisma.pujaOffering.create({data:{topicId:t.id,pricePaise:110000,available:true,updatedBy:"synthetic-qa"}});offers.push(t.id);}
 const historical={reviewStatus:"VERIFIED",reviewedAt:new Date(),evidenceUrl:"https://example.invalid/fixture",traditions:[topic]};
 check(partnerSupportsTopic(historical,topic),"reviewed exact capability");
 for(const patch of [{evidenceUrl:null},{evidenceUrl:" "},{evidenceUrl:"http://example.invalid/proof"},{evidenceUrl:"https://user:pass@example.invalid/proof"},{evidenceUrl:"https://example.invalid:8443/proof"},{evidenceUrl:"https://proof.local/a"},{reviewedAt:null},{reviewedAt:new Date("invalid")},{reviewStatus:"PENDING"},{reviewStatus:"SUSPENDED"},{traditions:["Puja"]}])check(!partnerSupportsTopic({...historical,...patch},topic),"unsafe legacy evidence/capability rejected");
 check(!(await getPujaLaunchState()).enabled,"default paid gate off");
 env.PUJA_BOOKINGS_ENABLED="true";env.PUJA_PAYMENTS_ENABLED="true";
 check(!(await getPujaLaunchState()).enabled,"no partner");
 await addPartner([topic]," ","VERIFIED");await addPartner([topic],"http://example.invalid/unsafe");
 await addPartner(["Puja"],"https://example.invalid/general");
 await addPartner([topic],"https://example.invalid/pending","PENDING");
 check(!(await getPujaLaunchState()).enabled,"malformed and generic evidence cannot activate payment");
 const first=await addPartner([topic],"https://example.invalid/qa-reference");
 let paid=await getPujaLaunchState();
 check(paid.enabled&&Object.keys(paid.offers).length===1&&paid.offers[topic].pricePaise===110000,"one exact paid service");
 for(const flag of ["PUJA_BOOKINGS_ENABLED","PUJA_PAYMENTS_ENABLED"]){env[flag]="false";check(!(await getPujaLaunchState()).enabled,"independent activation flag");env[flag]="true";}
 mailReady=false;check(!(await getPujaLaunchState()).enabled,"email disabled");mailReady=true;
 paymentReady=false;check(!(await getPujaLaunchState()).enabled,"payment disabled");paymentReady=true;
 const oldEmail=env.ADMIN_EMAIL;env.ADMIN_EMAIL="";check(!(await getPujaLaunchState()).enabled,"admin notification disabled");env.ADMIN_EMAIL=oldEmail;
 await prisma.pujaOffering.update({where:{topicId:topic},data:{pricePaise:110100}});
 check(!(await getPujaLaunchState()).enabled,"unapproved fee");
 await prisma.pujaOffering.update({where:{topicId:topic},data:{pricePaise:110000,available:false}});
 check(!(await getPujaLaunchState()).enabled,"unpublished offer");
 await prisma.pujaOffering.update({where:{topicId:topic},data:{available:true}});
 await prisma.pujaPartner.update({where:{id:first.id},data:{reviewStatus:"SUSPENDED"}});
 check(!(await getPujaLaunchState()).enabled,"revoked practitioner");
 env.PUJA_REQUEST_INTAKE_ENABLED="true";
 const requestOnly=await getPujaRequestState();
 check(requestOnly.enabled&&requestOnly.requestOnly&&pujaTopics.every(t=>requestOnly.offers[t.id]?.pricePaise===PUJA_PLATFORM_FEE_PAISE),"all 94 unpaid coordination request routes");
 check(requestableKumbhEvents(Date.now()).every(e=>requestOnly.offers[e.id]),"eligible Kumbh requests available");
 check(!(await getPujaLaunchState()).enabled,"unpaid mode never enables paid checkout");
 const input={topicId:topic,expectedPricePaise:PUJA_PLATFORM_FEE_PAISE,city:"Delhi",preferredDate:new Date(Date.now()+3*86400000).toISOString().slice(0,10),devoteeName:"Synthetic Devotee",gotra:null,sankalpNote:"Synthetic QA request only",customerPhone:"0000000000"};
 identity=null;await expect(await post(input),401);
 identity=owner;await expect(await post({...input,expectedPricePaise:PUJA_PLATFORM_FEE_PAISE+1}),409);
 await expect(await post({...input,topicId:"not-a-known-puja"}),422);
 const created=await expect(await post(input),201);
 check(created.charged===false&&created.paymentDueNow===false&&created.booking.status==="REQUESTED","no charge");
 await expect(await post(input),409);
 check(notices===1,"single isolated notice adapter");
 check((await expect(await bookingApi.GET(),200)).bookings.some(b=>b.id===created.booking.id),"owner history");
 identity=other;check((await expect(await bookingApi.GET(),200)).bookings.length===0,"private history");
 check(await prisma.payment.count({where:{userId:{in:ids}}})===0,"zero merchant rows");
 // Exercise all source-backed offers with reviewed synthetic groups of ten.
 for(let i=0;i<pujaTopics.length;i+=10)await addPartner(pujaTopics.slice(i,i+10).map(t=>t.id),"https://example.invalid/group-proof");
 paid=await getPujaLaunchState();
 check(paid.enabled&&paid.readyServiceCount===94&&pujaTopics.every(t=>paid.offers[t.id]?.pricePaise===110000),"all 94 source offers technically activate with approved inputs");
 check((await getPujaRequestState()).requestOnly===false,"separate paid readiness");
 env.PUJA_BOOKINGS_ENABLED="false";env.PUJA_REQUEST_INTAKE_ENABLED="false";
 check(!(await getPujaRequestState()).enabled,"both lanes disabled");
 identity=owner;await expect(await post({...input,topicId:pujaTopics[1].id}),503);
 check((await expect(await bookingApi.GET(),200)).bookings.length===1,"history survives disabled launch");
 console.log("S204_PUJA_LAUNCH_RUNTIME_PASS "+JSON.stringify({checks,sourcePujas:94,actualPostgres:true,paidAndUnpaidLanes:true,externalProviderCalls:0,productionWrites:0,actualFulfilmentClaimed:false}));
}finally{
 await prisma.pujaBookingRequest.deleteMany({where:{userId:{in:ids}}});
 await prisma.pujaPartner.deleteMany({where:{id:{in:partners}}});
 await prisma.pujaOffering.deleteMany({where:{topicId:{in:offers}}});
 for(const id of ids.reverse())await prisma.user.delete({where:{id}});
 await prisma.$disconnect();
}
