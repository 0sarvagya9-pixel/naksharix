/** Meaningful corruption/refusal checks for the current-source registry contract. */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {currentSourceInventory} from "./knowledge/current-source-inventory.mjs";
import {qualifyEntityRegistry} from "./knowledge/qualify-entity-registry.mjs";
import {sourceLoader} from "./qa-browser-module-loader.mjs";

export function registryQualificationChecks(registry, inventory = currentSourceInventory()) {
  const load = sourceLoader();
  const coverage = qualifyEntityRegistry(registry, inventory, {load});
  const find = (document, id) => document.entities.find(row=>row.id===id);
  const source = (document, id) => document.topics.find(row=>row.id===id);
  const cases = [
    ["omitted-current-topic", document=>document.entities.splice(document.entities.findIndex(row=>row.id==="rashi:aries"),1), /Unresolved registry edge/],
    ["stale-package-language", document=>find(document,"digital-package:business-name-numerology").attributes.productLanguage="en", /Current source attribute differs/],
    ["lost-nakshatra-index-policy", document=>delete find(document,"nakshatra:ashwini").attributes.robots, /Current source attribute differs/],
    ["lost-historical-provenance", document=>delete find(document,"rashi:aries").historicalSource, /Established identity\/provenance lost/],
    ["stale-source-file-pin", document=>document.sources["lib/search/public-catalogue.ts"].sha256="0".repeat(64), /Unpinned current source/],
    ["missing-fixture-pin", document=>delete document.sources["fixtures/knowledge/pr168-source-topics-v1.json.gz"], /Unpinned immutable inventory fixture/],
    ["missing-public-search-binding", document=>document.consumers=document.consumers.filter(row=>!(row.consumer==="public-search"&&row.key==="/panchang")), /Public search consumer coverage/],
    ["missing-calculator-bindings", document=>document.consumers=document.consumers.filter(row=>row.consumer!=="calculator-catalogue"), /Calculator consumer coverage/],
    ["incorrect-terminology-identity", document=>document.consumers.find(row=>row.consumer==="localization-terminology"&&row.key==="rahu").entityId="term:lagna", /Localization canonical identity/],
    ["held-chart-promoted", document=>find(document,"varga:d2").status="active", /Held topic promoted/],
    ["deferred-offering-promoted", document=>find(document,"service:annual-puja").status="active", /Owner-deferred service promoted/],
    ["missing-package-component", document=>document.edges.splice(document.edges.findIndex(row=>row.relation==="includes"&&row.to.startsWith("digital-component:")),1), /Package component relationship lost/],
    ["invented-source-entity", document=>document.entities.push({...structuredClone(find(document,"term:lagna")),id:"term:invented",key:"invented"}), /Owning catalogue coverage: term/],
    ["unreachable-chart-sign-witness", (document,current)=>{
      find(document,"varga:d2:sun:sign-cancer").attributes.witnessLongitude=0.125;
      source(current,"varga:d2:sun:sign-cancer").attributes.witnessLongitude=0.125;
    }, /Unreachable Varga witness/],
    ["wrong-dasha-order", (document,current)=>{
      find(document,"dasha:ketu:venus").attributes.lords=["graha:venus","graha:ketu"];
      source(current,"dasha:ketu:venus").attributes.lords=["graha:venus","graha:ketu"];
    }, /Dasha ordered identity differs/],
    ["duplicated-comparison", (document,current)=>{
      const rows=document.entities.filter(row=>row.semanticType==="moon-sign-comparison");
      rows[1].attributes.moonSigns=[...rows[0].attributes.moonSigns];
      source(current,rows[1].id).attributes.moonSigns=[...rows[0].attributes.moonSigns];
    }, /Mirrored or repeated comparison counted twice/],
    ["unsupported-forecast-period", (document,current)=>{
      find(document,"horoscope-selection:aries:daily:general").attributes.period="hourly";
      source(current,"horoscope-selection:aries:daily:general").attributes.period="hourly";
    }, /Unsupported forecast period/],
    ["wrong-annual-time-scope", (document,current)=>{
      find(document,"yearly-guide:2027:aries:01").attributes.sampleDate="2028-01-01";
      source(current,"yearly-guide:2027:aries:01").attributes.sampleDate="2028-01-01";
    }, /Annual combination has a different time scope/],
  ];
  for (const [name, mutate, expected] of cases) {
    const changed = structuredClone(registry), current = structuredClone(inventory);
    mutate(changed,current);
    assert.throws(()=>qualifyEntityRegistry(changed,current,{load}),expected,name);
  }
  return {result:"PASS",positive:1,negative:cases.length,negativeCases:cases.map(([name])=>name),coverage};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  assert(process.argv[2],"Expected current registry JSON");
  console.log(JSON.stringify(registryQualificationChecks(JSON.parse(readFileSync(process.argv[2],"utf8")))));
}
