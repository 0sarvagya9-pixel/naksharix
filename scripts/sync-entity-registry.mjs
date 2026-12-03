// Install a content-addressed immutable revision. Read a previously returned revision to roll back a consumer.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {PrismaClient} from "@prisma/client";

export async function installRegistry(db,bytes){
  const revision=createHash("sha256").update(bytes).digest("hex");
  const {entities,edges,...metadata}=JSON.parse(bytes);
  assert(metadata.version===1&&Array.isArray(entities)&&entities.length&&Array.isArray(edges));
  const ids=new Set(entities.map(e=>e.id));
  assert.equal(ids.size,entities.length,"Duplicate entity");
  for(const e of entities){
    assert(Object.hasOwn(metadata.sources,e.source)&&metadata.sources[e.source].sha256.match(/^[a-f0-9]{64}$/),"Unknown source");
    assert(e.id===e.kind+":"+e.key.split(":").map(encodeURIComponent).join(":"),"Noncanonical ID");
  }
  for(const e of edges)assert(ids.has(e.from)&&ids.has(e.to)&&e.from!==e.to,"Unresolved edge");
  const inserted=await db.$transaction(async tx=>{
    const n=await tx.$executeRaw`INSERT INTO public."NxRegistryRevision"(hash,version,metadata)
      VALUES(${revision},1,${JSON.stringify(metadata)}::jsonb) ON CONFLICT(hash) DO NOTHING`;
    if(n){
      await tx.$executeRaw`INSERT INTO public."NxRegistryEntity"(revision,id,kind,source_key,payload)
        SELECT ${revision}, e->>'id', e->>'kind', e->>'key', e FROM jsonb_array_elements(${JSON.stringify(entities)}::jsonb) AS e`;
      await tx.$executeRaw`INSERT INTO public."NxRegistryEdge"(revision,source_id,target_id,relation)
        SELECT ${revision}, e->>'from', e->>'to', e->>'relation' FROM jsonb_array_elements(${JSON.stringify(edges)}::jsonb) AS e`;
    }
    const [count]=await tx.$queryRaw`SELECT
      (SELECT count(*)::int FROM public."NxRegistryEntity" WHERE revision=${revision}) AS entities,
      (SELECT count(*)::int FROM public."NxRegistryEdge" WHERE revision=${revision}) AS edges`;
    assert(count.entities===entities.length&&count.edges===edges.length,"Incomplete registry revision");
    return Boolean(n);
  });
  return {revision,inserted,entities:entities.length,edges:edges.length};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const client=new PrismaClient();
  try{console.log(JSON.stringify(await installRegistry(client,readFileSync(process.argv[2]))));}
  finally{await client.$disconnect();}
}
