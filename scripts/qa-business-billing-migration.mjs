import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import fs from "node:fs";
import {PrismaClient} from "@prisma/client";
const url=new URL(process.env.DATABASE_URL??"postgresql://invalid/invalid");
assert.equal(process.env.CI,"true");assert.notEqual(process.env.VERCEL_ENV,"production");
assert.equal(process.env.EMAIL_PROVIDER,"disabled");
assert.ok(["postgresql:","postgres:"].includes(url.protocol)&&["localhost","127.0.0.1"].includes(url.hostname)&&url.port==="5432"&&["/naksharix","/naksharix_r30"].includes(url.pathname)&&url.username==="postgres","DISPOSABLE_BILLING_MIGRATION_ONLY");
assert.ok([...url.searchParams].every(([key,value])=>key==="schema"&&value==="public"),"DISPOSABLE_BILLING_CONNECTION_OPTIONS_ONLY");
const prisma=new PrismaClient();
try{
 const [exists]=await prisma.$queryRaw`SELECT to_regclass('public."BusinessBillingDraft"') IS NOT NULL AS present`;
 // The normal CI path starts with a Prisma-created table. Keep it in place:
 // dropping it would hide a migration that omits constraints on an upgrade.
 const snapshot=()=>prisma.$queryRaw`SELECT count(*)::int AS rows,md5(coalesce(jsonb_agg(to_jsonb(d) ORDER BY to_jsonb(d)::text)::text,'[]')) AS digest FROM public."BusinessBillingDraft" d`;
 const before=exists.present?(await snapshot())[0]:null;
 const file="deploy/sql/20261129-business-billing-drafts.sql";
 const rounds=[];
 for(let round=1;round<=2;round++){
  execFileSync(process.execPath,["node_modules/prisma/build/index.js","db","execute","--file",file,"--schema","prisma/schema.prisma"],{stdio:"inherit"});
  const [counts]=await prisma.$queryRaw`SELECT
   (SELECT count(*)::int FROM pg_constraint WHERE conrelid='public."BusinessBillingDraft"'::regclass AND contype='c') AS checks,
   (SELECT count(*)::int FROM pg_constraint WHERE conrelid='public."BusinessBillingDraft"'::regclass AND contype='f') AS foreign_keys,
   (SELECT count(*)::int FROM pg_constraint WHERE conrelid='public."BusinessBillingDraft"'::regclass AND conname='BusinessBillingDraft_payment_owner_fkey' AND condeferrable AND condeferred) AS deferred_payment_owner_keys,
   (SELECT count(*)::int FROM pg_trigger WHERE tgrelid='public."BusinessBillingDraft"'::regclass AND tgname='BusinessBillingDraft_immutable' AND tgenabled<>'D') AS immutable_triggers`;
  assert.deepEqual(counts,{checks:7,foreign_keys:3,deferred_payment_owner_keys:1,immutable_triggers:1});
  if(before)assert.deepEqual((await snapshot())[0],before,"Existing billing draft rows must survive both migration applications unchanged");
  rounds.push({round,...counts});
  console.log("BILLING_MIGRATION_PASS",JSON.stringify({round,...counts}));
 }
 const receipt={result:"BILLING_MIGRATION_PASS",sourceCommit:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),migrationSha256:createHash("sha256").update(fs.readFileSync(file)).digest("hex"),existingTable:exists.present,existingRows:before?.rows??0,existingRowsUnchanged:true,resetTables:false,rounds,scope:"Disposable loopback PostgreSQL only; no production or provider mutation"};
 if(process.env.BILLING_MIGRATION_OUTPUT)fs.writeFileSync(process.env.BILLING_MIGRATION_OUTPUT,JSON.stringify(receipt,null,2)+"\n");
 console.log("BILLING_MIGRATION_SCOPE=disposable_localhost_only;production_writes=0");
}finally{await prisma.$disconnect();}
