// Read one exact reconciliation result for each in-scope language. Never maps
// disputed selections, term counts or a draft bundle to a publishable edition.
import fs from "node:fs";
import path from "node:path";
import {collectRoyalSources} from "./royal-editions/source.mjs";
import {editionFromCorpus} from "./royal-editions/from-corpus.mjs";
import {inScopeLanguageRegistry} from "../lib/global-languages.mjs";
const [corpusFile,selectedDir,out]=process.argv.slice(2);
if(!out)throw Error("Usage: qa-royal-edition-coverage.mjs CORPUS RECONCILED_DIR OUT");
const read=file=>JSON.parse(fs.readFileSync(file,"utf8"));
const corpus=read(corpusFile),{manifest}=collectRoyalSources(),rows=[];
const original=new Set(["en","hi","hinglish"]);
for(const {code} of inScopeLanguageRegistry){
 const selection=read(path.join(selectedDir,code+".json"));
 if(selection.locale!==code)throw Error("Selected-file locale mismatch: "+code);
 const edition=editionFromCorpus(manifest,corpus,selection);
 rows.push({locale:code,selected:edition.entries.length,missing:edition.missingIds.length,disputed:edition.disputedIds.length,
   invalid:edition.invalid.length,completeEditorialBundle:edition.missingIds.length===0});
}
const additional=rows.filter(row=>!original.has(row.locale));
const stats={corpusSha256:corpus.corpusSha256,sourceFingerprint:manifest.fingerprint,royalUnits:manifest.units.length,
  measuredLocales:rows.length,additionalLocales:additional.length,additionalCompleteEditorialBundles:additional.filter(row=>row.completeEditorialBundle).map(row=>row.locale),
  additionalSelectedSlots:additional.reduce((sum,row)=>sum+row.selected,0),nativeApprovals:0,rows};
fs.writeFileSync(out,JSON.stringify(stats,null,2)+"\n");
console.log(JSON.stringify({measuredLocales:stats.measuredLocales,additionalLocales:stats.additionalLocales,
  additionalSelectedSlots:stats.additionalSelectedSlots,additionalCompleteEditorialBundles:stats.additionalCompleteEditorialBundles,
  mostCompleteAdditional:[...additional].sort((a,b)=>b.selected-a.selected||a.locale.localeCompare(b.locale)).slice(0,8)}));
