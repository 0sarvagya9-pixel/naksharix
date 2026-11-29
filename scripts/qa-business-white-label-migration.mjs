/** Apply and reapply the reviewed R31 SQL to existing disposable Prisma tables. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {Prisma,PrismaClient} from "@prisma/client";

const database=new URL(process.env.DATABASE_URL??"postgresql://invalid/invalid");
assert.equal(process.env.CI,"true");
assert.notEqual(process.env.VERCEL_ENV,"production");
assert.equal(process.env.EMAIL_PROVIDER,"disabled");
assert.ok(["postgresql:","postgres:"].includes(database.protocol)&&["localhost","127.0.0.1"].includes(database.hostname)&&database.port==="5432"&&["/naksharix","/naksharix_r31"].includes(database.pathname)&&database.username==="postgres","R31_DISPOSABLE_MIGRATION_ONLY");
assert.ok([...database.searchParams].every(([key,value])=>key==="schema"&&value==="public"),"R31_DISPOSABLE_CONNECTION_OPTIONS_ONLY");

const prisma=new PrismaClient();
const migration="deploy/sql/20261129-r31-white-label.sql";
const tables=["R31BrandAsset","R31BrandProfile","R31ReportGrant","R31DomainClaim","R31ReportPreview"];
const existingTables=["User","BusinessTenant","BusinessApiKey","BusinessUsageCall","BusinessUsageMonth","Payment","ReportRequest","Invoice","Subscription"];
// SQL identifiers cannot be value parameters. Compose only these static,
// reviewed SQL fragments; no database name or external string becomes SQL.
const tableReferences={
 User:Prisma.sql`public."User"`,BusinessTenant:Prisma.sql`public."BusinessTenant"`,
 BusinessApiKey:Prisma.sql`public."BusinessApiKey"`,BusinessUsageCall:Prisma.sql`public."BusinessUsageCall"`,
 BusinessUsageMonth:Prisma.sql`public."BusinessUsageMonth"`,Payment:Prisma.sql`public."Payment"`,
 ReportRequest:Prisma.sql`public."ReportRequest"`,Invoice:Prisma.sql`public."Invoice"`,Subscription:Prisma.sql`public."Subscription"`,
 R31BrandAsset:Prisma.sql`public."R31BrandAsset"`,R31BrandProfile:Prisma.sql`public."R31BrandProfile"`,
 R31ReportGrant:Prisma.sql`public."R31ReportGrant"`,R31DomainClaim:Prisma.sql`public."R31DomainClaim"`,R31ReportPreview:Prisma.sql`public."R31ReportPreview"`
};
async function snapshot(names){
 const rows=[];
 for(const name of names){
  assert.ok([...tables,...existingTables].includes(name));
  const [exists]=await prisma.$queryRaw`SELECT to_regclass(${`public."${name}"`}) IS NOT NULL AS present`;
  if(!exists.present)continue;
  const [state]=await prisma.$queryRaw(Prisma.sql`SELECT count(*)::int AS rows,md5(coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text)::text,'[]')) AS digest FROM ${tableReferences[name]} t`);
  rows.push({table:name,...state});
 }
 return rows;
}
try{
 // Preserve current tables and rows, including any earlier synthetic data.
 // A fresh-install rehearsal is separately performed from the old source schema.
 const before=await snapshot([...existingTables,...tables]);
 const rounds=[];
 for(let round=1;round<=2;round++){
  execFileSync(process.execPath,["node_modules/prisma/build/index.js","db","execute","--file",migration,"--schema","prisma/schema.prisma"],{stdio:"inherit"});
  const [counts]=await prisma.$queryRaw`SELECT
   (SELECT count(*)::int FROM information_schema.tables WHERE table_schema='public' AND table_name IN ('R31BrandAsset','R31BrandProfile','R31ReportGrant','R31DomainClaim','R31ReportPreview')) AS tables,
   (SELECT count(*)::int FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public' AND t.relname IN ('R31BrandAsset','R31BrandProfile','R31ReportGrant','R31DomainClaim','R31ReportPreview') AND c.contype='c' AND c.convalidated) AS checks,
   (SELECT count(*)::int FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public' AND t.relname IN ('R31BrandAsset','R31BrandProfile','R31ReportGrant','R31DomainClaim','R31ReportPreview') AND c.contype='f' AND c.convalidated) AS foreign_keys,
   (SELECT count(*)::int FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public' AND c.contype='f' AND c.condeferrable AND c.condeferred AND c.conname IN ('R31BrandProfile_tenantId_assetHash_fkey','R31ReportPreview_profileId_tenantId_fkey','R31ReportPreview_grantId_tenantId_fkey')) AS deferred_tenant_keys,
   (SELECT count(*)::int FROM pg_trigger g JOIN pg_class t ON t.oid=g.tgrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public' AND NOT g.tgisinternal AND g.tgenabled='O' AND g.tgname IN ('R31BrandAsset_immutable','R31BrandProfile_bound','R31ReportGrant_bound','R31DomainClaim_bound','R31ReportPreview_bound')) AS immutable_triggers,
   (SELECT count(*)::int FROM pg_index WHERE indexrelid=to_regclass('public."R31DomainClaim_verified_hostname_key"') AND indisunique AND indisvalid AND indpred IS NOT NULL) AS verified_hostname_indexes,
   (SELECT count(*)::int FROM pg_indexes WHERE schemaname='public' AND indexname='R31DomainClaim_hostname_key') AS legacy_global_hostname_indexes`;
  assert.deepEqual(counts,{tables:5,checks:5,foreign_keys:8,deferred_tenant_keys:3,immutable_triggers:5,verified_hostname_indexes:1,legacy_global_hostname_indexes:0});
  const [index]=await prisma.$queryRaw`SELECT pg_get_indexdef(indexrelid) AS definition FROM pg_index WHERE indexrelid='public."R31DomainClaim_verified_hostname_key"'::regclass`;
  assert.match(index.definition,/\(hostname\) WHERE \(status = 'VERIFIED'::text\)/,"Only a verified hostname is globally exclusive");
  assert.deepEqual(await snapshot(before.map(row=>row.table)),before,"Migration changed pre-existing data");
  rounds.push({round,...counts,existingRowsUnchanged:true});
  console.log("R31_MIGRATION_PASS "+JSON.stringify(rounds.at(-1)));
 }
 const receipt={result:"R31_MIGRATION_PASS",sourceCommit:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),migrationSha256:createHash("sha256").update(fs.readFileSync(migration)).digest("hex"),initialTables:before.map(({table,rows})=>({table,rows})),resetTables:false,rounds,scope:"Disposable loopback PostgreSQL only; reviewed SQL upgrade and repeat application; no production or external mutation"};
 if(process.env.R31_EVIDENCE_DIR){fs.mkdirSync(process.env.R31_EVIDENCE_DIR,{recursive:true});fs.writeFileSync(path.join(process.env.R31_EVIDENCE_DIR,"migration.json"),JSON.stringify(receipt,null,2)+"\n");}
}finally{await prisma.$disconnect();}
