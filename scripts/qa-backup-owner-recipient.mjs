import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const workflow=readFileSync('.github/workflows/free-encrypted-db-backup.yml','utf8');
const m=workflow.match(/node <<'NODE'\n([\s\S]*?)\n\s+NODE\n/);
assert.ok(m,'actual source guard must exist');
const guard=m[1].split('\n').map(line=>line.replace(/^ {10}/,'')).join('\n');
const host='fixture.invalid';
const url='postgresql://synthetic:synthetic@fixture.invalid/test?sslmode=require';
const valid=["age1r54rw3z3te4h3pvjn7ktn3knurkl5pc5yyhrkjz4vfhhezvk5wcq3wjku8","age1rc4ns32jtak8np5n5zkm4375u8h0kzq4yghncj2kvdc8mz5h5jcscsp6ye"];
const old="age1avd5935xphjzsqec79h5fae3sqen2w8nnwzgnwdqmxga56h3mcjsd09atm";
const test=(recipient,connection,expected)=>{
  const env={...process.env,EXPECTED_SOURCE_HOST:host,BACKUP_DATABASE_URL:connection,BACKUP_AGE_RECIPIENT:recipient};
  const result=spawnSync(process.execPath,['-e',guard],{env,encoding:'utf8'});
  assert.equal(result.status,expected?0:1,'actual source guard disposition');
  const combined=result.stdout+result.stderr;
  assert.ok(!combined.includes(connection),'connection never logged');
  if(expected){
    assert.match(combined,/OWNER_RECIPIENT_SHA256=[0-9a-f]{64}/);
    assert.match(combined,/OWNER_RECIPIENT_CONFIGURED=YES/);
  }else assert.doesNotMatch(combined,/OWNER_RECIPIENT_CONFIGURED=YES/);
};
for(const r of valid)test(r,url,true);
for(const r of [old,'',valid[0].toUpperCase(),valid[0]+' ',valid[0].slice(0,-1),valid[0].slice(0,-1)+(valid[0].endsWith('q')?'p':'q'),'AGE-SECRET-KEY-FAKE-FIXTURE','age1'+'q'.repeat(58),'ssh-ed25519 fixture'])test(r,url,false);
for(const u of ['not a url','postgresql://x:y@wrong.invalid/test?sslmode=require','postgresql://x:y@fixture.invalid/test?sslmode=disable','postgresql://fixture.invalid/test?sslmode=require'])test(valid[0],u,false);
console.log('S1_03_RECIPIENT_SOURCE_GUARD=PASS;CASES=15;SYNTHETIC_ONLY=YES');
