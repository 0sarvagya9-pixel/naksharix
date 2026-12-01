// Offline checkpoint only; never uses credentials, calls APIs or publishes campaigns.
import {mkdir,writeFile} from "node:fs/promises";
import {resolve,dirname,join} from "node:path";
import {fileURLToPath} from "node:url";
import {historicalLedger,validateRecurringLedger} from "./credit-history.mjs";
const root=dirname(fileURLToPath(import.meta.url));
const ledger=historicalLedger();const audit=validateRecurringLedger(ledger,new Date());
if(process.argv[2]==="--init-ledger"){
  const dir=process.env.NX_MARKETING_STATE_DIR;
  if(!dir||resolve(dir)!==dir)throw Error("Explicit absolute persistent state directory required");
  await mkdir(dir,{recursive:true,mode:0o700});
  await writeFile(join(dir,"ledger.json"),JSON.stringify(ledger,null,2),{flag:"wx",mode:0o600});
  console.log("Initialized historical ledger without overwrite; recurring execution remains blocked.");
}else if(process.argv[2]==="--preview"){
  const out=join(root,".acceptance-public");await mkdir(out,{recursive:true});
  const report={status:"OFFLINE_ONLY_RECURRING_BLOCKED",source:"three verified historical Vercel build receipts",...audit,successfulDrafts:10,estimatedSuccessfulUsd:0.039714,providerBalance:"NOT_VERIFIED",providerHardLimit:"NOT_VERIFIED",publishing:"DISABLED",newApiRequests:0};
  await writeFile(join(out,"receipt.json"),JSON.stringify(report,null,2));
  await writeFile(join(out,"index.html"),"<!doctype html><html><head><meta name=robots content=noindex,nofollow><title>NAKSHARIX offline credit checkpoint</title></head><body><h1>Offline credit checkpoint</h1><p>10 drafts; 11 historical reservations; USD 0.75 reserved. One request remains unresolved. No new API requests or publishing.</p><a href=receipt.json>Receipt</a></body></html>");
  console.log(JSON.stringify(report));
}else throw Error("Use --init-ledger or --preview; both are offline");
