import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { Sandbox } from "@vercel/sandbox";
import { get, put, list, del, head } from "@vercel/blob";
import { backupChecksum, MAX_BACKUP_BYTES, openBackup, sealBackup } from "@/lib/ops/backup-crypto";
import { EXPORT_WORKER, RESTORE_WORKER } from "@/lib/ops/backup-worker";
import { sendEmail } from "@/lib/email/email-service";
import {verifyRecoveryReceipt,receiptIsFresh,readRestoreCounts,sameRecoveryProof,type RecoveryReceipt} from "@/lib/ops/recovery-receipt";

const PREFIX="naksharix-recovery/v1/";
const EXPECTED_PROJECT="prj_hB0nIWZqcOeBstlRVHuNKUs27RP5";
export function dailyRecoveryConfigured() {
  return process.env.BACKUP_ENABLED === "true" && Boolean(process.env.BLOB_READ_WRITE_TOKEN) &&
    /^[a-f0-9]{64}$/i.test(process.env.BACKUP_ENCRYPTION_KEY||'') && Boolean(process.env.CRON_SECRET) &&
    Boolean(process.env.DIRECT_URL || process.env.DATABASE_URL) && Boolean(process.env.BACKUP_EXPECTED_SOURCE_HOST);
}
export function authorizedRecoveryRequest(request: Request) {
  const secret=process.env.CRON_SECRET;
  if (!secret || secret.length<32) return false;
  const supplied=request.headers.get('authorization')||'';
  return timingSafeEqual(createHash('sha256').update(supplied).digest(),createHash('sha256').update('Bearer '+secret).digest());
}
async function readPrivate(path: string, maxBytes: number) {
  const result=await get(path,{access:'private',useCache:false});
  if(!result||result.statusCode!==200)return null;
  if(result.blob.size>maxBytes)throw new Error('BACKUP_SIZE_LIMIT');
  const reader=result.stream.getReader(); const chunks:Uint8Array[]=[];let total=0;
  try { for(;;){const next=await reader.read();if(next.done)break;total+=next.value.byteLength;
    if(total>maxBytes)throw new Error('BACKUP_SIZE_LIMIT');chunks.push(next.value);}}
  finally {reader.releaseLock();}
  return Buffer.concat(chunks);
}
async function readReceipt(day:string):Promise<RecoveryReceipt|null> {
  try {
    const data=await readPrivate(PREFIX+'receipts/'+day+'.json',8192);if(!data)return null;
    const key=process.env.BACKUP_ENCRYPTION_KEY;
    if(!key||!/^[a-f0-9]{64}$/i.test(key))return null;
    const receipt=verifyRecoveryReceipt(JSON.parse(data.toString()),day,backupChecksum(Buffer.from(key,"hex")).slice(0,16),Date.now(),MAX_BACKUP_BYTES+64);
    if(!receipt)return null;
    // Receipt alone is not proof that the corresponding private ciphertext is still stored.
    const archive=await head(PREFIX+'archives/'+day+'.dump.aesgcm').catch(()=>null);
    if(!archive||archive.size!==receipt.bytes||!new URL(archive.url).hostname.endsWith('.private.blob.vercel-storage.com'))return null;
    return receipt;
  } catch { return null; }
}
export async function recoveryHealth() {
  if(!dailyRecoveryConfigured())return {configured:false,operational:false,reason:'protected_setup_missing'};
  const today=new Date();
  // A 36-hour window can span three UTC calendar dates shortly after midnight.
  for(const delta of [0,1,2]) {
    const day=new Date(today.getTime()-delta*86400000).toISOString().slice(0,10);
    const receipt=await readReceipt(day);
    if(receipt && receiptIsFresh(receipt,Date.now()))
      return {configured:true,operational:true,lastSuccessfulAt:receipt.completedAt,encrypted:true,restoreVerified:true,
        retentionDays:7,emailAccepted:receipt.emailAccepted};
  }
  return {configured:true,operational:false,reason:'fresh_verified_receipt_missing'};
}
async function notify(day:string,success:boolean,detail:string) {
  const to=process.env.EMAIL_QA_RECIPIENT;
  if(!to)return false;
  try {
    const result=await sendEmail({to,subject:`NAKSHARIX daily recovery ${success?'PASS':'FAILED'} — ${day}`,
      text:`NAKSHARIX operational notice\nDate (UTC): ${day}\n${detail}\nThis notice was sent by the production NAKSHARIX Resend adapter. It contains no customer or birth data.`,
      idempotencyKey:`naksharix-recovery-${day}-${success?'pass':'failed'}`});
    return result.sent;
  }catch{return false;}
}
export async function runDailyRecovery() {
  if(process.env.VERCEL_ENV!=='production' || (process.env.VERCEL_PROJECT_ID && process.env.VERCEL_PROJECT_ID!==EXPECTED_PROJECT))
    throw new Error('BACKUP_PRODUCTION_SCOPE_REQUIRED');
  if(!dailyRecoveryConfigured())throw new Error('BACKUP_PROTECTED_SETUP_MISSING');
  const day=new Date().toISOString().slice(0,10),existing=await readReceipt(day);
  if(existing)return {unchanged:true,receipt:existing};
  const lockPath=PREFIX+'locks/'+day+'.json';
  const priorLock=await head(lockPath).catch(()=>null);
  if(priorLock) {
    if(Date.now()-priorLock.uploadedAt.getTime()<6*60000)throw new Error('BACKUP_ALREADY_RUNNING');
    await del(priorLock.url,{ifMatch:priorLock.etag});
  }
  const lock=await put(lockPath,JSON.stringify({startedAt:new Date().toISOString()}),{
    access:'private',addRandomSuffix:false,allowOverwrite:false,contentType:'application/json'});
  let sandbox:Sandbox|null=null;let stage='sandbox_start';
  try {
    // Same-region egress: the Neon production database lives in AWS us-east-1.
    // US-East iad1 Sandbox with explicit Neon-only egress was tested to reach
    // PostgreSQL TLS/auth handshake; never allow arbitrary outbound hosts.
    sandbox=await Sandbox.create({runtime:'node22',timeout:285000,resources:{vcpus:1},persistent:false,region:'iad1'});
    stage='postgres_tools';
    const install=await sandbox.runCommand({cmd:'bash',args:['-lc','dnf install -y postgresql17-server postgresql17 >/tmp/package-install.log 2>&1'],sudo:true,timeoutMs:60000});
    if(install.exitCode!==0)throw new Error('INSTALL_FAILED');
    // Postgres negotiates TLS after TCP. Vercel Sandbox firewall supports it
    // when the database hostname is explicitly allowed. Restrict egress
    // BEFORE passing source credentials to the worker.
    stage='postgres_network_policy';
    await sandbox.updateNetworkPolicy({allow:[process.env.BACKUP_EXPECTED_SOURCE_HOST!]});
    stage='postgres_tools_ready';
    await sandbox.writeFiles([{path:'/tmp/naksh-export.mjs',content:EXPORT_WORKER,mode:0o600},
      {path:'/tmp/naksh-restore.sh',content:RESTORE_WORKER,mode:0o700}]);
    stage='readonly_export';
    const dump=await sandbox.runCommand({cmd:'node',args:['/tmp/naksh-export.mjs'],timeoutMs:150000,env:{
      BACKUP_DATABASE_URL:process.env.DIRECT_URL||process.env.DATABASE_URL!,
      BACKUP_EXPECTED_SOURCE_HOST:process.env.BACKUP_EXPECTED_SOURCE_HOST!
    }});
    if(dump.exitCode!==0) {
      // Worker stderr contains only an explicit diagnostic enum; never log
      // raw pg_dump stderr, connection strings, SQL or customer data.
      const code=(await dump.stderr()).match(/BACKUP_EXPORT_CODE=([A-Z_]+)/)?.[1] || 'UNKNOWN';
      const allowed=new Set(['CONNECTION_URL','HOST_MISMATCH','CLIENT_MISSING','AUTH','PERMISSION','DNS',
        'NETWORK','PROBE_NETWORK','DUMP_NETWORK','TLS','LOCK_TIMEOUT','QUERY_TIMEOUT','CLIENT_TIMEOUT','CONNECT_PROBE','READONLY_GUARD',
        'VERSION','PG_OPTIONS','PG_DUMP','ARCHIVE_FILE','ARCHIVE_SIZE','UNKNOWN']);
      throw new Error('EXPORT_FAILED_'+(allowed.has(code)?code:'UNKNOWN'));
    }
    const plain=await sandbox.readFileToBuffer({path:'/tmp/naksh-source.dump'});
    if(!plain||plain.length>MAX_BACKUP_BYTES)throw new Error('ARCHIVE_INVALID');
    const key=process.env.BACKUP_ENCRYPTION_KEY!;
    const checksum=backupChecksum(plain), encrypted=sealBackup(plain,key);
    stage='private_ciphertext_upload';
    const archivePath=PREFIX+'archives/'+day+'.dump.aesgcm';
    // An interrupted earlier run may leave immutable ciphertext. Never overwrite it.
    const prior=await readPrivate(archivePath,MAX_BACKUP_BYTES+64).catch(()=>null);
    let stored:Buffer;
    if(prior)stored=prior;
    else {
      const blob=await put(archivePath,encrypted,{access:'private',addRandomSuffix:false,allowOverwrite:false,contentType:'application/octet-stream'});
      if(!new URL(blob.url).hostname.endsWith('.private.blob.vercel-storage.com'))throw new Error('PRIVATE_STORE_REQUIRED');
      const roundtrip=await readPrivate(blob.url,MAX_BACKUP_BYTES+64);if(!roundtrip)throw new Error('ROUNDTRIP_MISSING');stored=roundtrip;
    }
    stage='ciphertext_roundtrip';
    const restoredDump=openBackup(stored,key);
    if(!prior&&backupChecksum(restoredDump)!==checksum)throw new Error('CHECKSUM_MISMATCH');
    await sandbox.writeFiles([{path:'/tmp/naksh-roundtrip.dump',content:restoredDump,mode:0o600}]);
    stage='isolated_restore';
    const restore=await sandbox.runCommand({cmd:'bash',args:['/tmp/naksh-restore.sh'],timeoutMs:55000});
    if(restore.exitCode!==0)throw new Error('RESTORE_FAILED');
    const report=await sandbox.readFileToBuffer({path:'/tmp/naksh-restore-receipt.json'});
    const counts=readRestoreCounts(JSON.parse(report?.toString()||'{}'));
    if(!counts)throw new Error('RESTORE_SCHEMA_INCOMPLETE');
    const receipt:RecoveryReceipt={version:1,day,completedAt:new Date().toISOString(),bytes:stored.length,
      sha256:backupChecksum(restoredDump),keyFingerprint:backupChecksum(Buffer.from(key,'hex')).slice(0,16),
      encrypted:true,privateStore:true,restored:true,...counts,emailAccepted:false};
    stage='retention';
    const cutoff=Date.now()-7*86400000;
    for(const group of ['archives/','receipts/']) {
      const old=await list({prefix:PREFIX+group,limit:1000});
      const expired=old.blobs.filter(b=>b.uploadedAt.getTime()<cutoff && b.pathname.startsWith(PREFIX+group));
      if(expired.length)await del(expired.map(b=>b.url));
    }
    // Analytics retention is owned by the analytics collector; recovery never writes production rows.
    stage='receipt';
    if(!verifyRecoveryReceipt(receipt,day,receipt.keyFingerprint,Date.now(),MAX_BACKUP_BYTES+64))throw Error('RECEIPT_INVALID');
    const receiptPath=PREFIX+'receipts/'+day+'.json';
    // Announce success only after both the private ciphertext and its matching,
    // immutable restore receipt have been independently read back.
    const saved=await put(receiptPath,JSON.stringify(receipt),{access:'private',addRandomSuffix:false,allowOverwrite:false,contentType:'application/json'});
    const proof=await readReceipt(day);
    if(!proof||!sameRecoveryProof(receipt,proof))throw Error('RECEIPT_READBACK_FAILED');
    const accepted=await notify(day,true,`Encrypted private backup uploaded, downloaded, decrypted and restored in an isolated database. Restored tables: ${counts.tables}. Retention: 7 days. No production data was modified.`);
    if(accepted){
      try{
        await put(receiptPath,JSON.stringify({...proof,emailAccepted:true}),{access:'private',addRandomSuffix:false,allowOverwrite:true,ifMatch:saved.etag,contentType:'application/json'});
        const updated=await readReceipt(day);
        if(updated&&sameRecoveryProof(proof,updated)&&updated.emailAccepted)return {unchanged:false,receipt:updated};
      }catch{/* The restore proof remains valid; do not invent a persisted email acknowledgement. */}
    }
    return {unchanged:false,receipt:proof};
  }catch (error) {
    const diagnostic=error instanceof Error && /^EXPORT_FAILED_[A-Z_]+$/.test(error.message)
      ? error.message.slice('EXPORT_FAILED_'.length) : '';
    const suffix=diagnostic ? ' ('+diagnostic+')' : '';
    await notify(day,false,`The daily recovery task failed at stage: ${stage}${suffix}. Production database was not changed. Check the private operations dashboard; no successful restore is claimed.`);
    // Vercel Hobby can reject Sandbox.create with HTTP 402 after its monthly
    // quota is exhausted. Preserve a distinct, secret-free incident category
    // rather than misreporting this as a database connectivity failure.
    const providerError=error && typeof error==='object' ? error as {
      response?:{status?:number};status?:number;code?:string;message?:string
    } : null;
    const quotaBlocked=stage==='sandbox_start' && (
      providerError?.response?.status===402 || providerError?.status===402 ||
      providerError?.code==='payment_required' ||
      providerError?.message?.includes('Hobby plan usage limit exceeded')===true
    );
    throw new Error(quotaBlocked ? 'BACKUP_FAILED_SANDBOX_QUOTA_EXHAUSTED' :
      'BACKUP_FAILED_'+stage.toUpperCase()+(diagnostic?'_'+diagnostic:''));
  }finally {
    await sandbox?.stop().catch(()=>{});
    await del(lock.url,{ifMatch:lock.etag}).catch(()=>{});
  }
}
