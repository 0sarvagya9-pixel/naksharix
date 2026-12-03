import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

// Run real application handlers and validation against local Request objects.
// Persistence, mail and quota decisions are synthetic adapters: no account,
// provider, HTTP service, credential or external network is used.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(root, "package.json"));
const ts = require("typescript");
const { z } = require("zod");
const logs = [], passed = [];
let externalRequests = 0;
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => {
  externalRequests++;
  throw new Error("External requests are disabled in this isolated regression.");
};

const modules = {
  "next/server": require("next/server"),
  zod: require("zod"),
  "@/lib/monitoring/logger": { logger: { error: (...args) => logs.push(args) } }
};
function load(relative) {
  const source = fs.readFileSync(path.join(root, relative), "utf8");
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }
  }).outputText;
  const compiledModule = { exports: {} };
  const isolatedRequire = name => {
    if (Object.hasOwn(modules, name)) return modules[name];
    throw new Error("Unexpected isolated import: " + name);
  };
  new Function("require", "module", "exports", js)(isolatedRequire, compiledModule, compiledModule.exports);
  return compiledModule.exports;
}
async function test(name, action) {
  await action();
  passed.push(name);
}
function request(body, locale = "en", contentType = "application/json") {
  return new Request("https://fixture.invalid/api/auth/signup", {
    method: "POST",
    headers: { "content-type": contentType, cookie: "naksharix-language=" + locale },
    body
  });
}
function responseHeaders(response) {
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("set-cookie"), null);
}

try {
  modules["@/lib/security/sanitize"] = load("lib/security/sanitize.ts");
  modules["@/lib/db-transient"] = load("lib/db-transient.ts");
  const api = modules["@/lib/api"] = load("lib/api.ts");
  modules["@/lib/auth/safe-redirect"] = load("lib/auth/safe-redirect.ts");
  const schema = z.object({ name: z.string().min(2) });
  async function validateResponse(input, selectedSchema = schema, fields = []) {
    try { return api.ok(await api.validateJson(input, selectedSchema, fields)); }
    catch (error) { return api.handleApiError(error); }
  }

  for (const [name, body] of [
    ["truncated JSON", '{"name":'],
    ["unquoted property", '{name:"Synthetic Reader"}'],
    ["trailing comma", '{"name":"Synthetic Reader",}'],
    ["empty JSON body", ""]
  ]) {
    await test(name + " returns 400 without server-error logging", async () => {
      const before = logs.length;
      const response = await validateResponse(request(body));
      assert.equal(response.status, 400);
      assert.deepEqual(await response.json(), { error: "Request body must be valid JSON." });
      assert.equal(logs.length, before);
      responseHeaders(response);
    });
  }
  await test("valid JSON preserves input sanitation and success", async () => {
    const response = await validateResponse(request('{"name":"  Synthetic Reader  "}'));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { data: { name: "Synthetic Reader" } });
    responseHeaders(response);
  });
  await test("valid JSON schema failures remain 422", async () => {
    for (const body of ['{"name":7}', "null", "[]"]) {
      const response = await validateResponse(request(body));
      assert.equal(response.status, 422);
      assert.equal((await response.json()).error, "Validation failed");
    }
  });
  await test("content type contract remains 422", async () => {
    assert.equal((await validateResponse(request("{}", "en", "text/plain"))).status, 422);
  });
  await test("new credentials cannot be silently normalized", async () => {
    const response = await validateResponse(request('{"password":" leading-space"}'), z.object({ password: z.string() }), ["password"]);
    assert.equal(response.status, 422);
    assert.ok((await response.json()).details.fieldErrors.password.length);
  });
  await test("application SyntaxError remains a genuine 500", async () => {
    const before = logs.length;
    const response = await validateResponse(request('{"name":"Synthetic Reader"}'), schema.transform(() => {
      throw new SyntaxError("Synthetic internal parser failure");
    }));
    assert.equal(response.status, 500);
    assert.equal(logs.length, before + 1);
    assert.equal(logs.at(-1)[0], "api_error");
    assert.doesNotMatch(JSON.stringify(await response.json()), /Synthetic internal/);
  });
  await test("body consumption bug remains 500", async () => {
    const used = request('{"name":"Synthetic Reader"}');
    await used.text();
    assert.equal((await validateResponse(used)).status, 500);
  });
  await test("transient persistence failure remains 503", async () => {
    assert.equal(api.handleApiError({ code: "P1001" }).status, 503);
  });

  for (const [key, file] of [
    ["@/lib/i18n", "lib/i18n.ts"],
    ["@/lib/auth/auth-form-copy", "lib/auth/auth-form-copy.ts"],
    ["@/lib/auth/password-recovery-copy", "lib/auth/password-recovery-copy.ts"],
    ["@/lib/auth/verification-copy", "lib/auth/verification-copy.ts"]
  ]) modules[key] = load(file);
  const localized = modules["@/lib/auth/api-error-language"] = load("lib/auth/api-error-language.ts");
  for (const locale of ["en", "hi", "hinglish"]) {
    await test(locale + " auth response preserves 400/422/500/503 distinctions", async () => {
      const input = request("{", locale);
      const errors = localized.authErrorResponses(input);
      let malformed;
      try { await api.validateJson(input, schema); } catch (error) { malformed = error; }
      const response = errors.handleApiError(malformed);
      assert.equal(response.status, 400);
      assert.equal((await response.json()).error, locale === "en"
        ? "Request body must be valid JSON."
        : modules["@/lib/auth/auth-form-copy"].authFormCopy[locale].input);
      assert.equal(errors.handleApiError(new SyntaxError("Synthetic internal error")).status, 500);
      assert.equal(errors.handleApiError({ code: "P1001" }).status, 503);
      assert.equal(errors.handleApiError(schema.safeParse({ name: 7 }).error).status, 422);
    });
  }

  // Strict loader intentionally has no database, session, password or email
  // adapter while the retired handler is loaded and called.
  const retired = load("app/api/astrologer/onboarding/route.ts");
  let migrationPath;
  await test("retired onboarding responds honestly without registration side effects", async () => {
    const response = await retired.POST();
    const body = await response.json();
    assert.equal(response.status, 410);
    assert.equal(body.details.code, "LEGACY_ONBOARDING_RETIRED");
    assert.equal(body.details.signupEndpoint, "/api/auth/signup");
    assert.equal(body.data, undefined);
    migrationPath = body.details.signupPath;
    const target = new URL(migrationPath, "https://fixture.invalid");
    assert.equal(target.pathname, "/signup");
    assert.equal(target.searchParams.get("role"), "professional");
    assert.equal(target.searchParams.get("redirectTo"), "/astrologer/profile");
    responseHeaders(response);
  });
  await test("legacy page migrates to professional signup and profile continuation", async () => {
    const redirectSignal = new Error("Isolated redirect");
    let redirectPath;
    modules["next/navigation"] = { redirect: target => { redirectPath = target; throw redirectSignal; } };
    const page = load("app/astrologer/onboarding/page.tsx");
    assert.throws(() => page.default(), error => error === redirectSignal);
    assert.equal(redirectPath, migrationPath);
    assert.equal(fs.existsSync(path.join(root, "components/astrologer-onboarding-form.tsx")), false);
  });
  await test("actual middleware routes both legacy page forms to the same verified signup", async () => {
    modules["@/lib/kundli-guide-routes"] = load("lib/kundli-guide-routes.ts");
    modules["@/lib/localization/preview-availability"] = load("lib/localization/preview-availability.ts");
    modules["@/lib/business-integrations/white-label/host-binding"] = load("lib/business-integrations/white-label/host-binding.ts");
    const { middleware } = load("middleware.ts");
    const { NextRequest } = modules["next/server"];
    for (const pathname of ["/astrologer/onboarding", "/astrologer/onboarding/"]) {
      const response = middleware(new NextRequest("https://fixture.invalid" + pathname));
      assert.equal(response.status, 307);
      assert.equal(response.headers.get("location"), "https://fixture.invalid" + migrationPath);
      assert.equal(response.headers.get("set-cookie"), null);
    }
  });

  // Exercise the existing canonical route the legacy page now uses. Only its
  // external side effects are substituted; actual schema/API/locale code runs.
  let records, allowQuota, rejectProfile, delivered, quotaCalls, transactionCalls, cohortWrites;
  function resetSignup() {
    records = { users: [], profiles: [], otps: [] };
    allowQuota = true; rejectProfile = false; delivered = 0; quotaCalls = []; transactionCalls = 0; cohortWrites = 0;
  }
  modules["@/lib/db"] = { prisma: {
    auditLog: { deleteMany: async () => ({ count: 0 }) },
    $executeRaw: async () => { cohortWrites++; return 1; },
    user: { findFirst: async ({ where }) => records.users.find(row => where.email.mode === "insensitive"
      ? row.email.toLowerCase() === where.email.equals.toLowerCase()
      : row.email === where.email.equals) ?? null },
    $transaction: async work => {
      transactionCalls++;
      const pending = structuredClone(records);
      const profile = role => ({ create: async ({ data }) => {
        if (rejectProfile) throw new Error("Synthetic profile persistence failure");
        const row = { role, ...data }; pending.profiles.push(row); return row;
      } });
      const tx = {
        user: { create: async ({ data }) => {
          const row = { id: "synthetic-user", emailVerified: false, ...data };
          pending.users.push(row); return row;
        } },
        astrologerProfile: profile("ASTROLOGER"), consultantProfile: profile("CONSULTANT"),
        otpToken: { create: async ({ data }) => { pending.otps.push(data); return data; } }
      };
      const result = await work(tx);
      records = pending;
      return result;
    }
  } };
  modules["@/lib/auth/public-quota"] = {
    claimPublicAuthQuota: async input => { quotaCalls.push(input); return allowQuota; },
    trustedPublicClientIp: () => "synthetic-public-client"
  };
  modules["@/lib/auth/password"] = { hashPassword: async () => "synthetic-hash" };
  modules["@/lib/utils"] = { slugify: () => "synthetic-reader" };
  modules["@/lib/auth/otp-service"] = {
    normalizeAuthEmail: value => value.trim().toLowerCase(),
    prepareEmailVerificationOtp: () => ({ code: "synthetic-code", codeHash: "synthetic-code-hash", expiresAt: new Date(Date.now() + 60_000) }),
    replaceEmailVerificationOtpRecord: (tx, data) => tx.otpToken.create({ data }),
    deliverEmailVerificationOtp: async () => { delivered++; return { sent: false }; }
  };
  modules["@/lib/validations/auth"] = load("lib/validations/auth.ts");
  modules["server-only"] = {};
  modules["node:crypto"] = require("node:crypto");
  modules["@/lib/env"] = { env: { JWT_SECRET: "local-signup-contract-fixture-only" } };
  modules["@/lib/analytics/onboarding"] = load("lib/analytics/onboarding.ts");
  const signup = load("app/api/auth/signup/route.ts");
  function signupRequest(role, locale = "en", onboardingMeasurement) {
    return request(JSON.stringify({ name: "Synthetic Reader", email: "Synthetic.Reader@example.invalid", password: "SyntheticOnly!7352", role, locale, onboardingMeasurement }), locale);
  }
  for (const role of ["ASTROLOGER", "CONSULTANT"]) {
    await test(role + " canonical signup requires OTP and keeps review pending", async () => {
      resetSignup();
      const response = await signup.POST(signupRequest(role));
      const body = await response.json();
      assert.equal(response.status, 201);
      assert.equal(body.data.verificationRequired, true);
      assert.equal(body.data.deliverySent, false);
      assert.equal(body.data.onboardingReceipt, undefined);
      assert.equal(cohortWrites, 0);
      assert.equal(records.users.length, 1);
      assert.equal(records.users[0].email, "synthetic.reader@example.invalid");
      assert.equal(records.users[0].emailVerified, false);
      assert.equal(records.profiles.length, 1);
      assert.equal(records.profiles[0].role, role);
      assert.equal(records.profiles[0].status, "PENDING_REVIEW");
      assert.equal(records.profiles[0].availabilityStatus, "OFFLINE");
      assert.equal(records.otps.length, 1);
      assert.equal(transactionCalls, 1);
      assert.equal(delivered, 1);
      assert.deepEqual(quotaCalls, [{ scope: "signup-ip", key: "synthetic-public-client", limit: 5, windowSeconds: 3600 }]);
      responseHeaders(response);
    });
  }
  await test("only explicit signup measurement permission issues a private cohort receipt", async () => {
    for (const consent of [false, "true", true]) {
      resetSignup();
      const response = await signup.POST(signupRequest("USER", "en", consent));
      const body = await response.json();
      assert.equal(response.status, 201);
      if (consent === true) assert.match(body.data.onboardingReceipt, /^\d{4}-\d{2}-\d{2}\.[a-f0-9]{64}$/);
      else assert.equal(body.data.onboardingReceipt, undefined);
      assert.equal(cohortWrites, consent === true ? 1 : 0);
    }
  });
  await test("canonical signup profile failure rolls back account and OTP", async () => {
    resetSignup(); rejectProfile = true;
    const response = await signup.POST(signupRequest("ASTROLOGER"));
    assert.equal(response.status, 500);
    assert.deepEqual(records, { users: [], profiles: [], otps: [] });
    assert.equal(delivered, 0);
    responseHeaders(response);
  });
  await test("canonical quota rejection prevents all registration work", async () => {
    resetSignup(); allowQuota = false;
    assert.equal((await signup.POST(signupRequest("CONSULTANT"))).status, 429);
    assert.deepEqual(records, { users: [], profiles: [], otps: [] });
    assert.equal(transactionCalls, 0);
    assert.equal(delivered, 0);
  });
  await test("canonical duplicate rejection is case insensitive and leaves existing account intact", async () => {
    resetSignup(); records.users.push({ id: "existing-synthetic", email: "SYNTHETIC.READER@example.invalid" });
    const before = structuredClone(records);
    assert.equal((await signup.POST(signupRequest("ASTROLOGER"))).status, 409);
    assert.deepEqual(records, before);
    assert.equal(transactionCalls, 0);
    assert.equal(delivered, 0);
  });
  await test("canonical malformed body returns 400 before account creation", async () => {
    resetSignup();
    const response = await signup.POST(request("{", "hi"));
    assert.equal(response.status, 400);
    assert.deepEqual(records, { users: [], profiles: [], otps: [] });
    assert.equal(transactionCalls, 0);
    assert.equal(delivered, 0);
  });
  assert.equal(externalRequests, 0);
  const result = { cases: passed.length, passed, externalRequests, scope: "Actual API/body validation, localized errors, retired onboarding route, page redirect and canonical signup handler; synthetic persistence/quota/mail adapters. No live account creation or provider acceptance claim." };
  if (process.env.NAKSHARIX_REGISTRATION_JSON_QA_OUTPUT) fs.writeFileSync(process.env.NAKSHARIX_REGISTRATION_JSON_QA_OUTPUT, JSON.stringify(result, null, 2));
  console.log("REGISTRATION_JSON_CONTRACT_PASS " + JSON.stringify(result));
} finally {
  globalThis.fetch = originalFetch;
}
