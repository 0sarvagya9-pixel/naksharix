// Protected preview only. Ordinary preview defaults to a database-only read/test.
// Only an exact, fresh, enabled database permit selects the finite live worker.
import {neon} from "@neondatabase/serverless";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {createCreditOnlyStore} from "./credit-only.mjs";
import {selectAcceptance} from "./select-acceptance.mjs";
async function main(){
 const environment=process.env.VERCEL_ENV,branch=process.env.VERCEL_GIT_COMMIT_REF,sha=process.env.VERCEL_GIT_COMMIT_SHA;
 if(environment!=="preview"||branch!=="ops/naksharix-marketing-engine-20261130")throw Error("Invalid preview target");
 if(!process.env.DATABASE_URL)throw Error("Private database configuration missing");
 const valid=typeof sha==="string"&&/^[a-f0-9]{40}$/.test(sha);
 const permitMatches=valid?await createCreditOnlyStore(neon(process.env.DATABASE_URL),sha).permitted():false;
 const script=selectAcceptance({environment,branch,sha,permitMatches});
 console.log("NX_MARKETING_ACCEPTANCE_MODE "+(script==="credit-only-acceptance.mjs"?"FINITE_CREDIT_ONLY":"OFFLINE_DATABASE_ONLY"));
 const r=spawnSync(process.execPath,[fileURLToPath(new URL("./"+script,import.meta.url))],{stdio:"inherit",env:process.env});
 if(r.error||r.status!==0)process.exitCode=1;
}
main().catch(()=>{console.error("Marketing build selector stopped safely.");process.exitCode=1});
