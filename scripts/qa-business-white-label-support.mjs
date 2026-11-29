import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module,{createRequire} from "node:module";
import {randomUUID} from "node:crypto";

const db=new URL(process.env.DATABASE_URL||"postgresql://invalid/invalid");
assert.equal(process.env.CI,"true");
assert.ok(["postgresql:","postgres:"].includes(db.protocol)&&["localhost","127.0.0.1"].includes(db.hostname)&&db.port==="5432"&&["/naksharix","/naksharix_r31"].includes(db.pathname)&&db.username==="postgres","R31_DISPOSABLE_DATABASE_ONLY");
assert.ok([...db.searchParams].every(([key,value])=>key==="schema"&&value==="public"),"R31_DISPOSABLE_CONNECTION_OPTIONS_ONLY");
assert.notEqual(process.env.VERCEL_ENV,"production");assert.equal(process.env.EMAIL_PROVIDER,"disabled");
process.env.NODE_ENV="test";process.env.ASTROLOGY_PROVIDER="own_engine";
process.env.B2B_INTEGRATION_ENABLED="false";process.env.B2B_WHITE_LABEL_ENABLED="false";
process.env.JWT_SECRET="r31-disposable-synthetic-key-secret-only-20261129";
let identity=null,blockedNetworkCalls=0;
globalThis.fetch=async()=>{blockedNetworkCalls++;throw Error("R31_EXTERNAL_NETWORK_FORBIDDEN");};
export const require=createRequire(import.meta.url),ts=require("typescript");
const originalResolve=Module._resolveFilename,originalLoad=Module._load;
Module._resolveFilename=function(name,...args){return originalResolve.call(this,name.startsWith("@/")?path.resolve(name.slice(2)):name,...args);};
Module._load=function(name,...args){
 if(name==="server-only")return {};
 if(name==="@/lib/auth/jwt")return {getCurrentUser:async()=>identity};
 if(name==="@/lib/auth/roles")return {getAdminApiUser:async()=>identity&&["ADMIN","SUPER_ADMIN"].includes(identity.role)?identity:null};
 if(name==="@/lib/security/rate-limit")return {sharedRateLimitResponse:async()=>null};
 return originalLoad.call(this,name,...args);
};
require.extensions[".ts"]=function(module,file){module._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);};
export const {prisma}=require("@/lib/db"),{env}=require("@/lib/env");
export const setIdentity=value=>{identity=value;};
export const networkCalls=()=>blockedNetworkCalls;
export const evidence=path.resolve(process.env.R31_EVIDENCE_DIR||process.env.PACKAGE_QA_DIR||"r31-qa-output");
fs.mkdirSync(evidence,{recursive:true});
export const rows=[];
export async function scenario(name,operation){await operation();rows.push(name);console.log("R31_CASE_PASS "+name);}
export async function rejects(operation,pattern){await assert.rejects(operation,pattern);}
export function post(handler,input,url="/api/business-branding"){
 return handler(new Request("http://localhost"+url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input)}));
}
export async function expectStatus(response,wanted){assert.equal(response.status,wanted,await response.clone().text());return response;}
export async function setup(){
 const ids=[],reportIds=[],receiptIds=[],run=randomUUID().replaceAll("-","");
 async function user(label,role="USER"){
  const value=await prisma.user.create({data:{name:"R31 fictional "+label,email:"r31-"+run+"-"+label+"@example.invalid",role,emailVerified:new Date()}});ids.push(value.id);return value;
 }
 const admin=await user("owner-admin","SUPER_ADMIN"),ordinaryAdmin=await user("additional-admin","ADMIN"),owner=await user("tenant-owner"),other=await user("other-owner");
 const ledger=require("@/lib/business-integrations/ledger");
 env.B2B_INTEGRATION_ENABLED="true";
 async function tenant(who,label){
  const value=await ledger.createTenant(admin.id,{ownerEmail:who.email,displayName:"Fictional tenant "+label,brandName:"Fictional Partner",contractReference:"Synthetic contract "+run+" "+label,contractExpiresAt:new Date(Date.now()+90*86400000).toISOString().slice(0,10),monthlyUnitLimit:50,unitPricePaise:100,scopes:["chart","panchang"],ownerConfirmed:true});assert.ok(value);return value;
 }
 const tenantA=await tenant(owner,"A"),tenantB=await tenant(other,"B");
 return {admin,ordinaryAdmin,owner,other,tenantA,tenantB,run,reportIds,receiptIds,
  async cleanup(){
   if(reportIds.length)await prisma.reportRequest.deleteMany({where:{id:{in:reportIds}}});
   if(receiptIds.length)await prisma.auditLog.deleteMany({where:{id:{in:receiptIds}}});
   await prisma.auditLog.deleteMany({where:{actorId:{in:ids}}});
   for(const id of ids.reverse())await prisma.user.deleteMany({where:{id}});
   assert.equal(await prisma.r31BrandAsset.count({where:{tenantId:{in:[tenantA.id,tenantB.id]}}}),0,"Tenant cascade erased private assets");
   assert.equal(await prisma.r31ReportPreview.count({where:{tenantId:{in:[tenantA.id,tenantB.id]}}}),0,"Tenant cascade erased private previews");
  }
 };
}
export async function approvedBrand(fixture,tenant,owner,{name="Fictional Example Partner",derivatives=true,colour="#187468"}={}){
 const brands=require("@/lib/business-integrations/white-label/brands"),contract=require("@/lib/business-integrations/white-label/contract"),sharp=require("sharp");
 const grant=await brands.grantR31Reports(fixture.admin.id,{action:"grant",tenantId:tenant.id,scope:contract.R31_SCOPE,contractReference:"Synthetic R31 licence "+fixture.run+tenant.id,expiresAt:new Date(Date.now()+60*86400000).toISOString(),allowOwnedReportDerivatives:derivatives,ownerConfirmed:true});
 const bytes=await sharp({create:{width:128,height:64,channels:4,background:colour}}).png().toBuffer();
 const draft=await brands.createR31Brand(owner.id,{action:"brand-draft",tenantId:tenant.id,displayName:name,licenceReference:"Synthetic logo licence "+fixture.run,logo:{mimeType:"image/png",base64:bytes.toString("base64")}});
 const brand=await brands.approveR31Brand(fixture.admin.id,{action:"brand-approve",tenantId:tenant.id,profileId:draft.id,assetHash:draft.assetHash,licenceReference:draft.licenceReference,licenceReviewed:true,attributionConfirmed:true});
 return {brand,grant,bytes};
}
export function receipt(name,extra={}){
 assert.equal(blockedNetworkCalls,0,"No provider or external fetch was attempted");
 const result={name,passed:rows.length,failed:0,scenarios:rows,externalCalls:blockedNetworkCalls,scope:"Actual services, handlers, renderer and disposable PostgreSQL; synthetic fixtures and authenticated identity adapter; no merchant, mail, DNS writes or commercial approval",...extra};
 fs.writeFileSync(path.join(evidence,name+".json"),JSON.stringify(result,null,2)+"\n");console.log(name.toUpperCase()+"_PASS "+JSON.stringify({...result,scenarios:undefined}));
}
