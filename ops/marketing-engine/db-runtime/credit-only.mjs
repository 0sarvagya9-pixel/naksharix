// Finite, owner-authorized credit-only run; never substitutes for an enforced provider hard limit.
import {createStore,executeOne} from "./runner.mjs";
export const JOB_IDS=Object.freeze(["social-kundli-matching-reflection-20261201","social-lo-shu-free-tool-20261201"]);
const check=(v,m)=>{if(!v)throw Error(m)};
export function createCreditOnlyStore(sql,sha){
 check(typeof sha==="string"&&/^[a-f0-9]{40}$/.test(sha),"Exact commit required");
 const base=createStore(sql);
 return {
   ...base,
   async permitted(){const r=await sql`select enabled,permit_sha= ${sha}::text as matches,clock_timestamp()<least(evidence_valid_until,grant_stop_at)-interval '2 minutes' as fresh from nx_marketing.credit_only_control where singleton`;return r.length===1&&r[0].enabled===true&&r[0].matches===true&&r[0].fresh===true;},
   async reserve(id){check(JOB_IDS.includes(id),"Outside finite job scope");const r=await sql`select * from nx_marketing.reserve_credit_only(${id}::text,${sha}::text)`;check(r.length===1,"Reservation response missing");return r[0];},
   async close(){await sql`update nx_marketing.credit_only_control set enabled=false where singleton and permit_sha=${sha}::text and enabled`;},
 };
}
export async function executeFiniteBatch({store,apiKey,fetcher=fetch}){
 check(await store.permitted(),"Credit-only permit absent or expired");
 const results=[];
 try{
   for(const jobId of JOB_IDS){
     const r=await executeOne({store,jobId,apiKey,fetcher,enabled:true});
     results.push(r);
     if(r.status!=="DRAFT_REQUIRES_REVIEW")break;
   }
   return results;
 }finally{await store.close();}
}
