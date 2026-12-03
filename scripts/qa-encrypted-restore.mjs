import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { sealBackup, openBackup } from '../lib/ops/backup-crypto.ts';
import { RESTORE_WORKER } from '../lib/ops/backup-worker.ts';
import { readRestoreCounts } from '../lib/ops/recovery-receipt.ts';
import { portableRestoreScript } from './ops/portable-recovery-workers.mjs';
const url=new URL(process.env.DATABASE_URL||'postgresql://invalid/invalid');
if(process.env.CI!=='true'||!['postgresql:','postgres:'].includes(url.protocol)||!['localhost','127.0.0.1'].includes(url.hostname)||url.port!=='5432'||url.pathname!=='/naksharix'||url.username!=='postgres')throw new Error('DISPOSABLE_LOCALHOST_ONLY');
const cleanEnv={...process.env};
for(const key of ['PGHOST','PGHOSTADDR','PGPORT','PGUSER','PGDATABASE','PGOPTIONS','PGSERVICE','PGSERVICEFILE','PGPASSFILE'])delete cleanEnv[key];
const run=(cmd,args,env={})=>{
 const r=spawnSync(cmd,args,{encoding:'utf8',timeout:90000,env:{...cleanEnv,...env}});
 if(r.status!==0){
  const code=(r.stderr||'').match(/BACKUP_RESTORE_CODE=([A-Z_]+)/)?.[1];
  console.error('ISOLATED_RECOVERY_FAILURE',JSON.stringify({command:cmd,status:r.status,signal:r.signal,code:code||r.error?.code||'UNKNOWN'}));
 }
 assert.equal(r.status,0,cmd+' failed in isolated recovery rehearsal');return r;
};
const psql=['--no-psqlrc','--no-password','--host=127.0.0.1','--port=5432','--username=postgres','--dbname=naksharix','-v','ON_ERROR_STOP=1','-Atqc'];
const counts="SELECT json_build_object('tables',(SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'),'indexes',(SELECT count(*) FROM pg_indexes WHERE schemaname='public'),'foreignKeys',(SELECT count(*) FROM information_schema.table_constraints WHERE table_schema='public' AND constraint_type='FOREIGN KEY'))";
const fixture='naksharix_restore_qa_fixture';
let inserted=false;
let createdMarketingSchema=false;
const marketingFixture='nx_marketing.'+fixture;
const marketingShape="SELECT json_build_object('value',sum(id),'rows',count(*),'index',to_regclass('nx_marketing.naksharix_test_parent_idx') IS NOT NULL,'fk',EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='"+marketingFixture+"'::regclass AND contype='f'),'sequence',pg_get_serial_sequence('"+marketingFixture+"','id') IS NOT NULL) FROM "+marketingFixture;
try {
  rmSync('/tmp/naksh-restore-receipt.json',{force:true});
  run('psql',[...psql,"CREATE TABLE public."+fixture+" (id integer PRIMARY KEY, value text NOT NULL); INSERT INTO public."+fixture+" VALUES (1,'synthetic-recovery-marker-v1'),(2,'synthetic-recovery-marker-v2');"]);
  inserted=true;
  createdMarketingSchema=run('psql',[...psql,"SELECT to_regnamespace('nx_marketing') IS NULL"]).stdout.trim()==='t';
  if(createdMarketingSchema)run('psql',[...psql,'CREATE SCHEMA nx_marketing']);
  run('psql',[...psql,'CREATE TABLE '+marketingFixture+' (id serial PRIMARY KEY, parent_id integer REFERENCES public.'+fixture+'); CREATE INDEX naksharix_test_parent_idx ON '+marketingFixture+' (parent_id); INSERT INTO '+marketingFixture+' (parent_id) VALUES (1),(2)']);
  const expected=JSON.parse(run('psql',[...psql,counts],{PGOPTIONS:'-c default_transaction_read_only=on'}).stdout);
  assert.ok(readRestoreCounts(expected),'Source must satisfy minimum protected schema inventory');
  run('pg_dump',['--host=127.0.0.1','--port=5432','--username=postgres','--dbname=naksharix','--format=custom','--no-owner','--no-privileges','--file=/tmp/naksh-synthetic.dump'],{PGOPTIONS:'-c default_transaction_read_only=on'});
  // A historical public-only archive can be restored but must fail the full-coverage gate.
  run('pg_dump',['--host=127.0.0.1','--port=5432','--username=postgres','--dbname=naksharix','--format=custom','--no-owner','--no-privileges','--schema=public','--file=/tmp/naksh-roundtrip.dump']);
  writeFileSync('/tmp/naksh-rehearsal.sh',RESTORE_WORKER,{mode:0o700});
  const partial=spawnSync('bash',['/tmp/naksh-rehearsal.sh'],{encoding:'utf8',timeout:90000,env:cleanEnv});
  assert.equal(partial.status,1);
  assert.match(partial.stderr,/BACKUP_RESTORE_CODE=MARKETING_COVERAGE/);
  console.log('HISTORICAL_PUBLIC_ONLY_ARCHIVE=REJECTED_FOR_FULL_COVERAGE');
  const source=readFileSync('/tmp/naksh-synthetic.dump'),key=randomBytes(32).toString('hex');
  const encrypted=sealBackup(source,key);writeFileSync('/tmp/naksh-synthetic.dump.aesgcm',encrypted,{mode:0o600});
  const recovered=openBackup(readFileSync('/tmp/naksh-synthetic.dump.aesgcm'),key);assert.deepEqual(recovered,source);
  writeFileSync('/tmp/naksh-roundtrip.dump',recovered,{mode:0o600});
  // Check the restored rows BEFORE the worker's exit trap stops the isolated cluster.
  const markerCheck="\nstage=FIXTURE_DATA\npsql --no-psqlrc --no-password --dbname=naksharix_restore -v ON_ERROR_STOP=1 -Atqc \"SELECT string_agg(value, ',' ORDER BY id) FROM public."+fixture+"\" > /tmp/naksh-restore-marker.txt\n";
  const marketingCheck='\npsql --no-psqlrc --no-password --dbname=naksharix_restore -v ON_ERROR_STOP=1 -Atqc "'+marketingShape+'" > /tmp/naksh-marketing-marker.json\n';
  writeFileSync('/tmp/naksh-rehearsal.sh',RESTORE_WORKER+marketingCheck+markerCheck,{mode:0o700});
  run('bash',['/tmp/naksh-rehearsal.sh']);
  assert.deepEqual(JSON.parse(readFileSync('/tmp/naksh-marketing-marker.json','utf8')),{value:3,rows:2,index:true,fk:true,sequence:true});
  console.log('MARKETING_ROWS_INDEX_CROSS_SCHEMA_FK_SEQUENCE=PASS');
  const receipt=JSON.parse(readFileSync('/tmp/naksh-restore-receipt.json','utf8'));
  assert.deepEqual(readRestoreCounts(receipt),readRestoreCounts(expected),'Restore must reproduce exact current schema counts, not a historical fixed table count');
  assert.equal(readFileSync('/tmp/naksh-restore-marker.txt','utf8').trim(),'synthetic-recovery-marker-v1,synthetic-recovery-marker-v2');
  console.log(JSON.stringify({result:'ENCRYPTED_RESTORE_PASS',...receipt,dataFixtureVerified:true,scope:'isolated_synthetic_database_only'}));
  const root=mkdtempSync('/tmp/naksh-portable-');
  try{
    writeFileSync(root+'/roundtrip.dump',recovered,{mode:0o600});
    writeFileSync(root+'/restore.sh',portableRestoreScript(root)+markerCheck.replace('/tmp/naksh-restore-marker.txt',root+'/marker.txt'),{mode:0o700});
    run('bash',[root+'/restore.sh']);
    const portable=JSON.parse(readFileSync(root+'/restore-receipt.json','utf8'));
    assert.deepEqual(readRestoreCounts(portable),readRestoreCounts(expected));
    assert.equal(readFileSync(root+'/marker.txt','utf8').trim(),'synthetic-recovery-marker-v1,synthetic-recovery-marker-v2');
    console.log(JSON.stringify({result:'PORTABLE_SOCKET_RESTORE_PASS',...portable,dataFixtureVerified:true,scope:'isolated synthetic PostgreSQL, private Unix socket'}));
  } finally { rmSync(root,{recursive:true,force:true}); }
} finally {
  if(inserted)run('psql',[...psql,'DROP TABLE IF EXISTS '+marketingFixture]);
  if(createdMarketingSchema)run('psql',[...psql,'DROP SCHEMA nx_marketing']);
  if(inserted)run('psql',[...psql,'DROP TABLE public.'+fixture]);
  for(const file of ['/tmp/naksh-synthetic.dump','/tmp/naksh-synthetic.dump.aesgcm','/tmp/naksh-roundtrip.dump','/tmp/naksh-rehearsal.sh','/tmp/naksh-restore-receipt.json','/tmp/naksh-restore-marker.txt','/tmp/naksh-marketing-marker.json'])rmSync(file,{force:true});
}
