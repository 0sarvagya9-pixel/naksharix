import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {PrismaClient} from "@prisma/client";
import {installRegistry} from "./sync-entity-registry.mjs";
import {sourceLoader} from "./qa-browser-module-loader.mjs";
import {assertSourceOntology} from "./qa-source-ontology.mjs";
import {registryQualificationChecks} from "./qa-registry-source-qualification.mjs";

const tmp=mkdtempSync(path.join(tmpdir(),"nx-entities-"));
const build=file=>execFileSync(process.execPath,["scripts/build-entity-registry.mjs",file]);
const migration=readFileSync("deploy/sql/20261203-canonical-entity-registry.sql","utf8");
const db=new PrismaClient();
try{
  const url=new URL(process.env.DATABASE_URL);
  assert(process.env.CI==="true"&&["localhost","127.0.0.1","postgres"].includes(url.hostname)&&url.pathname==="/naksharix","Disposable database required");
  const file=path.join(tmp,"entities.json"),repeat=path.join(tmp,"repeat.json");
  build(file);build(repeat);
  const bytes=readFileSync(file);
  assert.deepEqual(bytes,readFileSync(repeat));
  const inventory=JSON.parse(bytes), byKind=kind=>inventory.entities.filter(e=>e.kind===kind);
  assertSourceOntology(inventory,true);
  const sourceQualification=registryQualificationChecks(inventory);
  assert.equal(byKind("product").length,112);
  assert.equal(byKind("product").filter(p=>p.status==="planned").length,100);
  assert.equal(byKind("report").length,15);assert.equal(byKind("graha").length,9);assert.equal(byKind("rashi").length,12);
  assert.equal(byKind("nakshatra").filter(e=>e.semanticType==="nakshatra").length,27);assert.equal(byKind("bhava").length,12);assert.equal(byKind("karana").length,11);
  const ids=new Set(inventory.entities.map(e=>e.id));
  const {gunzipSync}=await import("node:zlib");
  const historical=JSON.parse(gunzipSync(readFileSync("fixtures/knowledge/pr168-source-topics-v1.json.gz")));
  assert(historical.topics.every(t=>ids.has(t.id)),"Original source IDs lost");
  const load=sourceLoader(), publicSearch=load("lib/search/public-catalogue.ts"), catalogue=load("lib/manual-catalogue.ts");
  const searchCatalogue=publicSearch.publicSearchCatalogue(catalogue.shopProducts);
  for(const e of searchCatalogue.filter(e=>["article","product","report"].includes(e.category)))assert(ids.has(e.entityId));
  for(const edge of inventory.edges)assert(ids.has(edge.from)&&ids.has(edge.to));
  const before=await db.$queryRaw`SELECT count(*)::int AS n FROM pg_tables WHERE schemaname='public'`;
  assert.equal((await db.$queryRaw`SELECT to_regclass('public."NxRegistryRevision"')::text AS name`)[0].name,null);
  // Rehearse rollback of the exact DDL before installing the projection for the fixture.
  assert.match(migration, /COMMIT;\s*$/u);
  const rollbackSql=migration.replace(/COMMIT;\s*$/u, () => `
    DO $$ BEGIN
      IF to_regclass('public."NxRegistryRevision"') IS NULL THEN
        RAISE EXCEPTION 'Registry DDL did not create its revision table';
      END IF;
    END $$;
    ROLLBACK;
  `);
  execFileSync("./node_modules/.bin/prisma",["db","execute","--stdin","--schema","prisma/schema.prisma"],{input:rollbackSql});
  assert.equal((await db.$queryRaw`SELECT to_regclass('public."NxRegistryRevision"')::text AS name`)[0].name,null);
  for(let pass=0;pass<2;pass++)execFileSync("./node_modules/.bin/prisma",["db","execute","--schema","prisma/schema.prisma","--file","deploy/sql/20261203-canonical-entity-registry.sql"]);
  const [v1,v2]=await Promise.all([installRegistry(db,bytes),installRegistry(db,bytes)]);
  assert.equal(v1.revision,v2.revision);assert.equal(Number(v1.inserted)+Number(v2.inserted),1);
  const [row]=await db.$queryRaw`SELECT payload FROM public."NxRegistryEntity" WHERE revision=${v1.revision} AND id='report:premium-kundli'`;
  assert.deepEqual(row.payload,inventory.entities.find(e=>e.id==="report:premium-kundli"));
  await assert.rejects(db.$executeRaw`INSERT INTO public."NxRegistryEdge" VALUES(${v1.revision},'report:premium-kundli','missing:fixture','includes')`);
  const duplicate={...inventory,edges:[...inventory.edges,inventory.edges[0]]};
  await assert.rejects(installRegistry(db,Buffer.from(JSON.stringify(duplicate))));
  const revis=await db.$queryRaw`SELECT count(*)::int AS n FROM public."NxRegistryRevision"`;
  assert.equal(revis[0].n,1,"Failed import must roll back every inserted row");
  const next=await installRegistry(db,Buffer.from(JSON.stringify({...inventory,scope:"Synthetic revision rollback exercise"})));
  assert.notEqual(next.revision,v1.revision);
  const [retained]=await db.$queryRaw`SELECT metadata FROM public."NxRegistryRevision" WHERE hash=${v1.revision}`;
  assert.equal(retained.metadata.scope,inventory.scope);
  const after=await db.$queryRaw`SELECT count(*)::int AS n FROM pg_tables WHERE schemaname='public'`;
  assert.equal(after[0].n,before[0].n+3);
  const [{version}]=await db.$queryRaw`SELECT version()`;
  console.log(JSON.stringify({result:"PASS",postgres:version,existingTables:before[0].n,addedTables:3,entities:v1.entities,edges:v1.edges,revision:v1.revision,sourceQualification,
    checks:["deterministic-build","complete-established-concept-ids","current-reference-source-pins","physical-phase-identity","held-ai-publication-gate","112-products","100-planned","15-reports","grahas-nakshatras-bhavas-zodiac-karanas","search-consumer","DDL-rollback","migration-replay","concurrent-idempotency","payload-roundtrip","foreign-key-rejection","failed-import-rollback","previous-revision-readable","schema-compatible"]}));
}finally{await db.$disconnect();rmSync(tmp,{recursive:true,force:true});}
