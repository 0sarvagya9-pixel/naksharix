import assert from 'node:assert/strict';
import {githubRecoveryHealth} from '../lib/ops/github-recovery-health.ts';
import {checkEncryptedRecovery} from './ops/check-encrypted-recovery.mjs';
const now=Date.parse('2026-12-03T12:00:00Z'), recent='2026-12-03T11:45:00Z', sha='b'.repeat(40);
const run={id:101,path:'.github/workflows/free-encrypted-db-backup.yml',head_branch:'main',head_sha:sha,status:'completed',conclusion:'success',event:'schedule',updated_at:recent,run_attempt:1,head_repository:{full_name:'0sarvagya9-pixel/naksharix'}};
const archive={id:202,name:'naksharix-encrypted-postgres-101',workflow_run:{id:101,head_branch:'main',head_sha:sha},expired:false,size_in_bytes:4096,digest:'sha256:'+'a'.repeat(64),created_at:recent,expires_at:'2026-12-10T11:45:00Z'};
const job={name:'encrypted-backup-and-restore',conclusion:'success',head_sha:sha,started_at:'2026-12-03T11:43:00Z',completed_at:recent,steps:['Restore encrypted archive into disposable isolated PostgreSQL 17','Upload only verified ciphertext to GitHub artifact storage'].map(name=>({name,conclusion:'success'}))};
function fixture({r=run,a=archive,j=job}={}) {
  return async url=>{const data=url.includes('/workflows/')?{workflow_runs:[r]}:url.endsWith('/artifacts')?{artifacts:[a]}:{jobs:[j]};return Response.json(data)};
}
const proof=await githubRecoveryHealth(fixture(),now);assert.equal(proof.operational,true);assert.equal(proof.artifactId,archive.id);
const invalid=[{r:{...run,head_branch:'other'}},{r:{...run,event:'pull_request'}},{r:{...run,path:'other'}},{r:{...run,head_repository:{full_name:'different/repository'}}},{r:{...run,conclusion:'failure'}},{r:{...run,updated_at:'2026-11-30T00:00:00Z'}},{a:{...archive,expired:true}},{a:{...archive,expires_at:'2026-12-04T11:45:00Z'}},{a:{...archive,created_at:'2026-12-03T11:40:00Z'}},{a:{...archive,digest:'not-a-digest'}},{a:{...archive,workflow_run:{...archive.workflow_run,head_sha:'a'.repeat(40)}}},{a:{...archive,created_at:'2026-12-04T00:00:00Z'}},{j:{...job,steps:job.steps.slice(1)}},{j:{...job,completed_at:'2026-11-30T12:00:00Z'}}];
for(const altered of invalid)assert.equal((await githubRecoveryHealth(fixture(altered),now)).operational,false);
assert.equal((await githubRecoveryHealth(async()=>Response.json({}, {status:403}),now)).reason,'github_metadata_unavailable');
const legacy={configured:true,operational:false,reason:'fresh_verified_receipt_missing'};
const watch=await checkEncryptedRecovery(async()=>Response.json({data:{...proof,providers:{vercel:legacy,github:proof}}}),now);assert.equal(watch.passed,false);
console.log(JSON.stringify({cases:invalid.length+3,passed:invalid.length+3,scope:'workflow identity, restore steps, source tree binding, retention, freshness, provider separation'}));
