import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";

// Actual route, validation and chart engine; identity/DB/AI are isolated seams.
// A file overlay lets the same test inspect a review candidate without editing
// the previously qualified checkout. No network, paid provider or real DB.
const root = process.cwd();
const overlay = process.env.LEGACY_KUNDLI_CANDIDATE;
const overlays = [overlay,process.env.CALCULATION_CONTRACT_CANDIDATE].filter(Boolean);
const require = createRequire(path.join(root, "package.json"));
const ts = require("typescript");
const results = [];
let networkAttempts = 0;
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => { networkAttempts++; throw Error("Network disabled in legacy Kundli qualification"); };

const body = { name: "Synthetic Calculation Reader", gender: "Prefer not to say", birthDate: "1990-01-15", birthTime: "10:30", birthPlace: "New Delhi", latitude: 28.6139, longitude: 77.209, timezone: "Asia/Kolkata", locale: "en" };
const state = { user: null, saves: [], interpretations: [], deletes: [], report: null, logs: [] };
const env = { NODE_ENV: "production", ASTROLOGY_PROVIDER: "own_engine" };
const seams = {
  "server-only": {},
  "@/lib/env": { env },
  "@/lib/auth/jwt": { getCurrentUser: async () => state.user },
  "@/lib/ai/gemini": { interpretKundli: async value => { state.interpretations.push(value); return "Isolated interpretation"; } },
  "@/lib/monitoring/logger": { logger: { error: (...args) => state.logs.push(args), info() {}, warn() {} } },
  "@/lib/db": { prisma: {
    kundli: { create: async ({ data }) => { state.saves.push(data); return { id: "synthetic-saved-kundli", ...data }; } },
    kundliReport: { findUnique: async () => state.report, delete: async value => { state.deletes.push(value); return state.report; } }
  } }
};
function loader(useOverlay = true, extraSeams = {}) {
  const cache = new Map();
  function resolve(name, from) {
    const base = name.startsWith("@/") ? path.join(root, name.slice(2)) : path.resolve(path.dirname(from), name);
    return [base, base+".ts", base+".tsx", base+".js", base+".mjs", base+".json", path.join(base,"index.ts")].find(file => {
      const candidate = useOverlay && overlays.map(folder=>path.join(folder,path.relative(root,file))).find(p=>fs.existsSync(p));
      return (candidate && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) || (fs.existsSync(file) && fs.statSync(file).isFile());
    }) ?? base;
  }
  function read(file) {
    const candidate = overlays.map(folder=>path.join(folder,path.relative(root,file))).find(p=>fs.existsSync(p));
    return fs.readFileSync(useOverlay && candidate && fs.existsSync(candidate) ? candidate : file, "utf8");
  }
  function load(relative) {
    const file = path.isAbsolute(relative) ? relative : path.join(root, relative);
    if (cache.has(file)) return cache.get(file).exports;
    const loadedModule = { exports: {} }; cache.set(file, loadedModule);
    if (file.endsWith(".json")) { loadedModule.exports = JSON.parse(read(file)); return loadedModule.exports; }
    const js = ts.transpileModule(read(file), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
    const local = name => Object.hasOwn(extraSeams,name) ? extraSeams[name] : Object.hasOwn(seams,name) ? seams[name] : (name.startsWith("@/") || name.startsWith(".")) ? load(resolve(name,file)) : require(name);
    new Function("require","module","exports",js)(local,loadedModule,loadedModule.exports);
    return loadedModule.exports;
  }
  return load;
}
function request(input=body, method="POST") {
  return new Request("https://fixture.invalid/api/kundli", { method, headers: { "content-type": "application/json" }, body: typeof input === "string" ? input : JSON.stringify(input) });
}
function headers(response) {
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
}
async function test(name, run) { await run(); results.push({ name, status: "PASS" }); }
function clear() { state.user=null; state.saves=[]; state.interpretations=[]; state.deletes=[]; state.report=null; env.ASTROLOGY_PROVIDER="own_engine"; }

try {
  const load = loader();
  const route = load("app/api/kundli/route.ts");
  const shared = load("lib/astrology/provider.ts");
  const adapter = load("lib/kundli/legacy-adapter.ts");
  const normalized = { name: body.name, gender: body.gender, dateOfBirth: new Date(body.birthDate), timeOfBirth: body.birthTime, birthPlace: body.birthPlace, latitude: body.latitude, longitude: body.longitude, timezone: body.timezone, language: body.locale };
  const canonical = await shared.getAstrologyProvider().getBirthChart(normalized);
  const encoded = value => JSON.parse(JSON.stringify(value));

  if (overlay) await test("baseline reproduced: legacy seeded positions vary with name", async () => {
    const old = loader(false)("app/api/kundli/route.ts");
    const a=await (await old.POST(request())).json(), b=await (await old.POST(request({...body,name:"Different Synthetic Reader"}))).json();
    assert.notDeepEqual(a.data.kundli.planetPositions, canonical.planetPositions);
    assert.notDeepEqual(a.data.kundli.planetPositions, b.data.kundli.planetPositions);
    clear();
  });
  await test("anonymous POST preserves the actual shared chart and exact D1/D9/dasha values", async () => {
    const response=await route.POST(request()); headers(response); assert.equal(response.status,200);
    assert.equal(response.headers.get("x-naksharix-calculation-contract"),"naksharix_calculation_contract_v1");
    const actual=(await response.json()).data.kundli;
    for (const [legacy,current] of [["planetPositions","planetPositions"],["houses","housePositions"],["dashas","vimshottariDasha"],["panchang","panchang"],["manglik","manglikDosha"]]) assert.deepEqual(actual[legacy],encoded(canonical[current]));
    assert.deepEqual(actual.lagnaChart,encoded(canonical.charts.lagna)); assert.deepEqual(actual.navamsaChart,encoded(canonical.charts.navamsa));
    assert.equal(actual.saved,false); assert.equal(state.saves.length,0); assert.equal(state.interpretations.length,1);
    assert.deepEqual(actual.transits,[]); assert.equal(actual.varshphal,null); assert.deepEqual(actual.lalKitabRemedies,[]);
    assert.deepEqual(actual.calculationAvailability,{yogas:true,transits:false,varshphal:false,lalKitabRemedies:false});
    assert.ok(actual.yogas.every(row=>row.strength==="Not graded"));
    assert.deepEqual(actual.doshas.map(row=>row.name),["Manglik","Kaal Sarp"]);
    clear();
  });
  await test("changing only the name cannot change planetary positions, charts, dasha or rule findings", async () => {
    const a=(await (await route.POST(request())).json()).data.kundli;
    const b=(await (await route.POST(request({...body,name:"Different Synthetic Reader"}))).json()).data.kundli;
    for(const key of ["planetPositions","houses","lagnaChart","navamsaChart","dashas","yogas","doshas","manglik","panchang"]) assert.deepEqual(a[key],b[key]);
    clear();
  });
  await test("signed-in POST persists the same calculated data with the authenticated owner", async () => {
    state.user={id:"synthetic-owner"};
    const response=await route.POST(request({...body,userId:"untrusted-owner"})); assert.equal(response.status,200);
    assert.equal(response.headers.get("x-naksharix-calculation-contract"),"naksharix_calculation_contract_v1");
    const actual=(await response.json()).data.kundli; assert.equal(actual.saved,true); assert.equal(actual.id,"synthetic-saved-kundli");
    assert.equal(state.saves.length,1); assert.equal(state.saves[0].userId,"synthetic-owner");
    assert.deepEqual(encoded(state.saves[0].planetPositions),encoded(canonical.planetPositions));
    assert.deepEqual(encoded(state.saves[0].dashas),encoded(canonical.vimshottariDasha));
    assert.deepEqual(Object.keys(state.saves[0]).sort(),["userId","name","gender","birthDate","birthTime","birthPlace","latitude","longitude","timezone","planetPositions","houses","lagnaChart","navamsaChart","dashas","yogas","doshas","panchang","manglik"].sort());
    clear();
  });
  for(const [name,patch] of [["invalid coordinates",{latitude:100}],["impossible time",{birthTime:"29:80"}],["invalid timezone",{timezone:"Invalid/Zone"}],["invalid date",{birthDate:"not-a-date"}],["missing name",{name:""}],["DST fold without recorded offset",{birthDate:"2026-11-01",birthTime:"01:30",timezone:"America/New_York"}]]) await test(name+" refuses before AI/storage",async()=>{
    const response=await route.POST(request({...body,...patch})); headers(response); assert.equal(response.status,422);
    assert.equal(state.saves.length,0); assert.equal(state.interpretations.length,0); clear();
  });
  await test("malformed JSON remains 400 before calculation side effects",async()=>{
    const response=await route.POST(request('{"name":')); assert.equal(response.status,400); assert.equal(state.saves.length,0); assert.equal(state.interpretations.length,0); clear();
  });
  for(const selected of ["mock","vedic_rishi","prokerala","divineapi","not_configured"]) await test("production "+selected+" provider cannot fall back to synthetic data",async()=>{
    env.ASTROLOGY_PROVIDER=selected;
    const response=await route.POST(request()); headers(response); assert.equal(response.status,503);
    assert.equal(state.saves.length,0); assert.equal(state.interpretations.length,0); assert.equal((await response.json()).data,undefined); clear();
  });
  for(const [name,mutate] of [["extra unknown planet",c=>{c.planetPositions.push({...c.planetPositions[0],planet:"Unknown"});}],["duplicate house",c=>{c.housePositions[1]={...c.housePositions[0]};}],["duplicate D1 house",c=>{c.charts.lagna[1]={...c.charts.lagna[0]};}],["duplicate D9 house",c=>{c.charts.navamsa[1]={...c.charts.navamsa[0]};}],["missing planet",c=>{c.planetPositions.pop();}],["duplicate Moon",c=>{c.planetPositions.push(c.planetPositions.find(p=>p.planet==="Moon"));}],["non-finite position",c=>{c.planetPositions[0].absoluteLongitude=Infinity;}],["missing D9",c=>{c.charts.navamsa=[];}],["missing dasha",c=>{c.vimshottariDasha=[];}],["missing yoga evidence",c=>{delete c.yogaAnalysis;}],["synthetic metadata",c=>{c.calculationMeta.provider="mock";}]]) await test(name+" cannot be admitted as a real chart",async()=>{
    const invalid=structuredClone(canonical); mutate(invalid); assert.throws(()=>adapter.legacyKundliFromChart(invalid),shared.AstrologyProviderUnavailableError);
  });
  for(const [name,result] of [["malformed provider response",async()=>({})],["provider transport failure",async()=>{throw Error("Synthetic failure");}]]) await test(name+" gives 503 with no AI/save",async()=>{
    const isolated=loader(true,{"@/lib/astrology/provider":{AstrologyProviderUnavailableError:shared.AstrologyProviderUnavailableError,getAstrologyProvider:()=>({getBirthChart:result})}})("app/api/kundli/route.ts");
    const response=await isolated.POST(request()); assert.equal(response.status,503); assert.equal(state.saves.length,0); assert.equal(state.interpretations.length,0); clear();
  });
  for(const [name,user,report,status] of [["anonymous",null,null,401],["missing",{id:"synthetic-owner"},null,404],["other owner",{id:"synthetic-owner"},{id:"report",userId:"different-owner"},403],["own report",{id:"synthetic-owner"},{id:"report",userId:"synthetic-owner"},200]]) await test("DELETE "+name+" retains its ownership outcome",async()=>{
    state.user=user; state.report=report;
    const response=await route.DELETE(request({reportId:"report"},"DELETE")); assert.equal(response.status,status); headers(response);
    assert.equal(state.deletes.length,status===200?1:0); clear();
  });
  if(overlay) await test("DELETE handler is byte-identical to the qualified baseline",async()=>{
    const original=fs.readFileSync(path.join(root,"app/api/kundli/route.ts"),"utf8");
    const candidate=fs.readFileSync(path.join(overlay,"app/api/kundli/route.ts"),"utf8");
    assert.equal(candidate.split("export async function DELETE")[1],original.split("export async function DELETE")[1]);
  });
  assert.equal(networkAttempts,0);
  const files=["app/api/kundli/route.ts","lib/kundli/legacy-adapter.ts","scripts/qa-legacy-kundli-provider.mjs","lib/astrology/calculation-contract.ts"].map(relative=>{
    const file=overlays.map(folder=>path.join(folder,relative)).find(p=>fs.existsSync(p))??path.join(root,relative);
    return {path:relative,sha256:createHash("sha256").update(fs.readFileSync(file)).digest("hex")};
  });
  const receipt={status:"PASS",scope:"Actual route/shared engine/schema/adapter; isolated identity, DB and AI; no external requests",passed:results.length,failed:0,networkAttempts,files,results};
  if(process.env.LEGACY_KUNDLI_RECEIPT) fs.writeFileSync(process.env.LEGACY_KUNDLI_RECEIPT,JSON.stringify(receipt,null,2)+"\n");
  console.log(JSON.stringify(receipt));
} finally { globalThis.fetch=originalFetch; }
