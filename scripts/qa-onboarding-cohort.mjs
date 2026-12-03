import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import Module, { createRequire } from "node:module";
import path from "node:path";

const db = new URL(process.env.DATABASE_URL || "https://invalid/");
assert.equal(process.env.CI, "true");
assert.equal(db.protocol, "postgresql:");
assert.ok(["localhost", "127.0.0.1"].includes(db.hostname));
assert.equal(db.pathname, "/naksharix_cohort_test");
assert.equal(process.env.EMAIL_PROVIDER, "disabled");
assert.notEqual(process.env.VERCEL_ENV, "production");
process.env.NODE_ENV = "test";
globalThis.fetch = () => { throw Error("External request refused"); };

const require = createRequire(import.meta.url);
const ts = require("typescript");
const originalLoad = Module._load;
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (name, ...args) {
  return originalResolve.call(this, name.startsWith("@/") ? path.resolve(name.slice(2)) : name, ...args);
};
const captured = new Map();
Module._load = function (name, ...args) {
  if (name === "server-only") return {};
  if (name === "@/lib/auth/jwt") return { setAuthCookie: async () => {} };
  if (name === "@/lib/email/email-service") return {
    getEmailReadiness: () => ({ emailEnabled: true }),
    sendEmail: async mail => {
      captured.set(mail.to, /\b(\d{6})\b/.exec(mail.text)?.[1]); return {sent:true};
    }
  };
  return originalLoad.call(this, name, ...args);
};
require.extensions[".ts"] = (mod, file) => mod._compile(ts.transpileModule(readFileSync(file,"utf8"), {
  compilerOptions: {module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}
}).outputText,file);

const { prisma } = require("@/lib/db");
const { POST: signup } = require("@/app/api/auth/signup/route");
const { POST: verify } = require("@/app/api/auth/otp/verify/route");
const client = require("@/lib/analytics/onboarding-client");
const { onboardingCohortSummary } = require("@/lib/analytics/onboarding");
const storage = new Map();
Object.defineProperty(globalThis, "localStorage", { value: {
  getItem: key => storage.get(key) ?? null, setItem: (key,value) => storage.set(key,value), removeItem: key => storage.delete(key)
}});
const receipts = [];
const uid = randomUUID();
let current = 10;
function request(path,body,headers={}) {
  return new Request("http://localhost"+path, {method:"POST",headers:{"content-type":"application/json","x-forwarded-for":"192.0.2."+current,...headers},body:JSON.stringify(body)});
}
async function register(consent,headers={}) {
  current++;
  const email="cohort-"+uid+"-"+current+"@example.test";
  const body={email,name:"Synthetic participant",password:"Fixture-password-27",role:"USER",onboardingMeasurement:consent};
  const res=await signup(request("/api/auth/signup",body,headers));assert.equal(res.status,201);
  const account=(await res.json()).data;assert.ok(captured.get(email));
  return {email,code:captured.get(email),receipt:account.onboardingReceipt,body};
}
const postCode=(person,receipt,headers={})=>verify(request("/api/auth/otp/verify",{email:person.email,code:person.code,onboardingReceipt:receipt},headers));
async function counts(started,verified) {
  const s=await onboardingCohortSummary();assert.equal(s.started,started);assert.equal(s.verified,verified);
}
try {
  // Dedicated disposable database only. A non-empty environment is never reset.
  await counts(0,0);
  assert.equal(client.onboardingConsented(),false);
  const denied=await register(undefined);
  assert.equal(denied.receipt,undefined);assert.equal((await postCode(denied)).status,200);await counts(0,0);
  receipts.push("no prior consent: genuine local signup and verification, zero cohort counters");

  client.setOnboardingConsent(true);
  const one=await register(client.onboardingConsented());client.rememberOnboardingReceipt(one.receipt);
  assert.ok(client.pendingOnboardingReceipt());await counts(1,0);
  assert.equal((await signup(request("/api/auth/signup",one.body))).status,409);await counts(1,0);
  const concurrent=await Promise.all([postCode(one,one.receipt),postCode(one,one.receipt)]);
  assert.deepEqual(concurrent.map(x=>x.status).sort(),[200,400]);await counts(1,1);
  receipts.push("consented signup, duplicate registration and concurrent OTP verification: one start and one conversion");

  const two=await register(true);client.rememberOnboardingReceipt(two.receipt);
  client.setOnboardingConsent(false);client.setOnboardingConsent(true);
  assert.equal(client.pendingOnboardingReceipt(),undefined);
  assert.equal((await postCode(two,client.pendingOnboardingReceipt())).status,200);await counts(2,1);
  receipts.push("withdrawing and later granting consent erases the earlier receipt");

  const other=await register(true);
  assert.equal((await postCode(other,one.receipt)).status,200);await counts(3,1);
  receipts.push("another account's receipt does not count verification");

  const dnt=await register(true,{dnt:"1"});assert.equal(dnt.receipt,undefined);await counts(3,1);
  const gpc=await register(true,{"sec-gpc":"1"});assert.equal(gpc.receipt,undefined);await counts(3,1);
  const interrupted=await register(true);
  assert.equal((await postCode(interrupted,interrupted.receipt,{"sec-gpc":"1"})).status,200);await counts(4,1);
  receipts.push("DNT and GPC suppress measurement and leave registration/verification functional");

  const malformed=await register(true);
  assert.equal((await postCode(malformed,"bad receipt")).status,200);await counts(5,1);
  receipts.push("malformed optional telemetry cannot reject a valid verification");

  const rows=await prisma.auditLog.findMany({where:{action:"analytics.onboarding.aggregate"}});
  assert.equal(rows.length,1);assert.equal(rows[0].actorId,null);
  assert.match(rows[0].targetId,/^\d{4}-\d{2}-\d{2}$/);assert.deepEqual(rows[0].metadata,{started:5,verified:1});
  assert.equal(JSON.stringify(rows).includes(uid),false);
  receipts.push("database holds one UTC-day bucket, no applicant, email, receipt or session identifier");
  console.log(JSON.stringify({environment:"disposable localhost PostgreSQL; intercepted email and cookie adapters; provider network disabled",tests:receipts,passed:receipts.length},null,2));
} finally { await prisma.$disconnect(); }
