// Private worker only. Never use a public HTTP endpoint or embed credentials in source.
import { neon } from "@neondatabase/serverless";
import { createStore,executeOne } from "./runner.mjs";
const mode=process.argv[2];
async function main(){
 if(!["--status","--next","--job"].includes(mode))throw Error("Use --status, --next or --job ID");
 if(!process.env.DATABASE_URL)throw Error("Private DATABASE_URL missing");
 const store=createStore(neon(process.env.DATABASE_URL));
 if(mode==="--status"){const s=await store.status();if(s.history_intact!==true)throw Error("Historical ledger not intact");console.log(JSON.stringify(s));return;}
 const r=await executeOne({store,jobId:mode==="--job"?process.argv[3]:null,apiKey:process.env.NAKSHARIX_MARKETING_OPENAI_API_KEY,enabled:process.env.NX_MARKETING_RECURRING_ENABLE==="true"});
 console.log(JSON.stringify(r));if(r.status==="UNRESOLVED")process.exitCode=1;
}
main().catch(()=>{console.error("Marketing runtime stopped; review private configuration or ledger.");process.exitCode=1});
