import assert from "node:assert/strict";
import {languageRegistry,findLanguage,normalizeGlobalLanguage,existingLocale,parseAcceptLanguage,resolveRegionalLanguage,inScopeLanguageRegistry,deferredLanguageCodes,isDeferredLanguage} from "../lib/global-languages.mjs";
const registry=languageRegistry;
const tests=["registry unique","scheduled languages","global breadth","manual wins","explicit route wins","MP","Tamil Nadu not falsely active","French not falsely active","browser weighted","q zero ignored","invalid input","Chinese variants","Roman Hindi","no geo overrides explicit English","no unsupported API locale"];
const results=[new Set(registry.map(r=>r.code)).size===registry.length,registry.filter(r=>r.group==="scheduled-indian").length===22,registry.length>=100,resolveRegionalLanguage({saved:"hi",acceptLanguage:"en",country:"FR"}).active==="hi",resolveRegionalLanguage({route:"es",saved:"hi"}).suggested==="es",resolveRegionalLanguage({country:"IN",region:"MP"}).active==="hi",resolveRegionalLanguage({country:"IN",region:"TN"}).suggested==="ta"&&resolveRegionalLanguage({country:"IN",region:"TN"}).active==="en",resolveRegionalLanguage({country:"FR"}).suggested==="fr"&&resolveRegionalLanguage({country:"FR"}).active==="en",resolveRegionalLanguage({country:"IN",region:"MP",acceptLanguage:"en;q=0.5,hi;q=0.9"}).active==="hi",parseAcceptLanguage("hi;q=0,en;q=1")[0]==="en",resolveRegionalLanguage({saved:"__proto__",country:"bad input",acceptLanguage:"invalid"}).active==="en",normalizeGlobalLanguage("zh-TW")==="zh-Hant",normalizeGlobalLanguage("hi-Latn-IN")==="hinglish",resolveRegionalLanguage({saved:"en",country:"IN",region:"MP"}).active==="en",existingLocale("ar")===undefined];
for(let i=0;i<tests.length;i++){assert.equal(results[i],true,tests[i]);console.log("PASS",tests[i]);}
console.log(`${tests.length}/${tests.length} tests; ${registry.length} catalog entries, not all released.`);

assert.equal(inScopeLanguageRegistry.length,140);
assert.deepEqual([...deferredLanguageCodes].sort(),["grt","kfa","tcy","trp"]);
for(const code of deferredLanguageCodes){
 assert.ok(findLanguage(code));assert.equal(isDeferredLanguage(code),true);
 assert.equal(inScopeLanguageRegistry.some(x=>x.code===code),false);
 assert.equal(resolveRegionalLanguage({acceptLanguage:code+",hi;q=0.5"}).suggested,"hi");
}
assert.equal(resolveRegionalLanguage({country:"IN",region:"TR"}).suggested,"hi");
assert.equal(resolveRegionalLanguage({country:"IN",region:"TR",saved:"en"}).active,"en");
console.log("OWNER_SCOPE_PASS 140 included; four deferred; no unsupported activation");

for (const [input, expected] of [["iw-IL","he"], ["in-ID","id"], ["tl-PH","fil"], ["prs-AF","prs"], ["hi-@",undefined], ["en--US",undefined]]) {
  assert.equal(normalizeGlobalLanguage(input), expected, input);
}
for (const entry of inScopeLanguageRegistry) {
  assert.equal(resolveRegionalLanguage({acceptLanguage: entry.code}).suggested, entry.code, entry.code);
}
console.log("140 browser language codes, three legacy browser aliases, Dari and invalid tags verified.");
