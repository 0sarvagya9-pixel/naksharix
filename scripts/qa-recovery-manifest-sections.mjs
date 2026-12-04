import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync, readFileSync, readdirSync, rmSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const script=path.resolve('scripts/ops/fingerprint-recovery-manifest.sh');
const sections=['schema','relation','column','index','constraint','trigger','routine','enum','policy','sequence','view','row'];
const sha=value=>createHash('sha256').update(value).digest('hex');
const privateMarker='SYNTHETIC_PRIVATE_RECORD_NEVER_LOG';
const directory=mkdtempSync(path.join(tmpdir(),'nx-recovery-sections-'));
let checks=0;
try{
  for(const [label,input] of [
    ['empty',''],
    ['all-sections',sections.map(section=>JSON.stringify([section,privateMarker,'हिंदी'])).join('\n')+'\n'],
    ['large-stream',Array.from({length:6000},(_,i)=>JSON.stringify(['row','synthetic',i,'a'.repeat(64)])).join('\n')+'\n'],
  ]){
    const output=path.join(directory,label+'.sha256');
    const result=spawnSync('bash',[script,output],{input,encoding:'utf8',env:{PATH:process.env.PATH},timeout:10000});
    assert.equal(result.status,0,label+': '+result.stderr);assert.equal(result.signal,null);
    assert.equal(result.stdout,'');assert.equal(result.stderr,'');
    assert.equal(readFileSync(output,'utf8'),sha(input)+'\n','Original full-stream SHA is byte-identical');
    const lines=readFileSync(output+'.sections','utf8').trimEnd().split('\n');
    assert.equal(lines.length,sections.length);
    for(const [index,section] of sections.entries()){
      const selected=input.split('\n').filter(Boolean).filter(line=>JSON.parse(line)[0]===section);
      assert.equal(lines[index],section+'\t'+sha(selected.length?selected.join('\n')+'\n':''));
    }
    assert.equal(statSync(output).mode&0o777,0o600);assert.equal(statSync(output+'.sections').mode&0o777,0o600);
    assert(!readFileSync(output+'.sections','utf8').includes(privateMarker));checks++;
  }
  const bad=spawnSync('bash',[script,path.join(directory,'bad.sha256')],{
    input:JSON.stringify([privateMarker,'sensitive'])+'\n',encoding:'utf8',env:{PATH:process.env.PATH},timeout:10000});
  assert.notEqual(bad.status,0);assert.equal(bad.signal,null);
  assert(!(bad.stdout+bad.stderr).includes(privateMarker));checks++;
  assert(readdirSync(directory).every(name=>!name.startsWith('.manifest-sections.')),'FIFO and worker files are removed');checks++;
  const quote=s=>"'"+s.replaceAll("'","'\\''")+"'";
  const upstream=spawnSync('bash',['-euo','pipefail','-c',`(printf '%s\\n' '["row","synthetic"]'; exit 37) | bash ${quote(script)} ${quote(path.join(directory,'upstream.sha256'))}`],
    {encoding:'utf8',env:{PATH:process.env.PATH},timeout:10000});
  assert.equal(upstream.status,37,'A failing database stream remains a failed pipeline');checks++;
}finally{rmSync(directory,{recursive:true,force:true});}
console.log(`RECOVERY_MANIFEST_SECTION_QA=PASS;CHECKS=${checks};FULL_DIGEST_UNCHANGED=YES;NO_DATABASE_OR_BACKUP_RUN=YES`);
