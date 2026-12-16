import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Prisma } from "@prisma/client";
import { sourceLoader } from "./qa-browser-module-loader.mjs";

// Execute the actual route and validation helpers. Only identity, persistence and
// logging are isolated. This does not verify a real provider or change a live DB.
const routeFile = "app/api/admin/puja-partners/route.ts";
const contractFile = "lib/admin/catalogue-client-contract.ts";
const baseline = {
  id: "synthetic-partner", name: "Synthetic service provider", region: "Synthetic region",
  traditions: ["ganesh-puja"], evidenceUrl: null, reviewStatus: "PENDING",
  reviewedAt: null, reviewedById: null, reviewNote: null,
  createdAt: new Date("2026-01-01T00:00:00Z"), updatedAt: new Date("2026-01-02T00:00:00Z")
};
const amendment = {
  action: "UPDATE_DETAILS", partnerId: baseline.id,
  expectedUpdatedAt: baseline.updatedAt.toISOString(),
  name: baseline.name, region: baseline.region, traditions: [...baseline.traditions],
  evidenceUrl: "https://example.org/synthetic-provider-evidence",
  note: "Synthetic evidence amendment"
};
let row, logs, admin, mode, calls;
function reset(overrides = {}) {
  row = structuredClone({ ...baseline, ...overrides }); logs = []; mode = null;
  admin = { id: "synthetic-admin", role: "SUPER_ADMIN" }; calls = [];
}
function selected(value, select) {
  if (!value) return null;
  return structuredClone(select ? Object.fromEntries(Object.keys(select).map(key => [key, value[key]])) : value);
}
function adapter(state) {
  return {
    findUnique: async ({ where, select }) => {
      calls.push({ method: "findUnique", where });
      return selected(state.row?.id === where.id ? state.row : null, select);
    },
    updateMany: async ({ where, data }) => {
      calls.push({ method: "updateMany", where, data });
      assert.deepEqual(Object.keys(where).sort(), ["id", "updatedAt"]);
      if (mode === "compare-conflict" || !state.row || state.row.id !== where.id || state.row.updatedAt.getTime() !== where.updatedAt.getTime()) return { count: 0 };
      state.row = { ...state.row, ...structuredClone(data) }; return { count: 1 };
    },
    update: async ({ where, data }) => {
      calls.push({ method: "update", where, data });
      assert.equal(where.id, state.row.id);
      state.row = { ...state.row, ...structuredClone(data) }; return selected(state.row);
    }
  };
}
const prisma = {
  pujaPartner: {
    create: async ({ data, select }) => {
      calls.push({ method: "create" }); row = { ...structuredClone(baseline), ...data, id: "synthetic-new-partner" };
      return selected(row, select);
    },
    findMany: async () => row ? [structuredClone(row)] : []
  },
  $transaction: async (operation, options) => {
    assert.equal(options.isolationLevel, Prisma.TransactionIsolationLevel.Serializable);
    calls.push({ method: "transaction" });
    if (mode === "serialization-conflict") throw new Prisma.PrismaClientKnownRequestError("Synthetic conflict", { code: "P2034", clientVersion: "synthetic" });
    const state = { row: structuredClone(row), logs: structuredClone(logs) };
    const result = await operation({ pujaPartner: adapter(state), adminActionLog: {
      create: async ({ data }) => {
        calls.push({ method: "audit" });
        if (mode === "audit-failure") throw Error("Synthetic audit persistence failure");
        state.logs.push(structuredClone(data)); return data;
      }
    } });
    row = state.row; logs = state.logs; return result;
  }
};
const load = sourceLoader({
  "@/lib/db": { prisma },
  "@/lib/auth/roles": { getAdminApiUser: async () => admin },
  "@/lib/monitoring/logger": { logger: { error() {}, warn() {}, info() {} } }
});
const route = load(routeFile), contract = load(contractFile);
const topic = load("lib/puja/service-catalogue.ts").allPujaTopics[0].id;
baseline.traditions = [topic]; amendment.traditions = [topic];
const request = (body, method = "PATCH") => new Request("https://fixture.invalid/api/admin/puja-partners", {
  method, headers: { "content-type": "application/json" }, body: typeof body === "string" ? body : JSON.stringify(body)
});
const results = [];
async function check(name, operation) { reset(); await operation(); results.push({ name, status: "PASS" }); }
async function response(body = amendment, expectedStatus = 200) {
  const result = await route.PATCH(request(body)); assert.equal(result.status, expectedStatus);
  assert.equal(result.headers.get("cache-control"), "no-store"); return result.json();
}
function unchanged(before) { assert.deepEqual(row, before); assert.equal(logs.length, 0); }
const savedFetch = globalThis.fetch;
globalThis.fetch = async () => { throw Error("External network forbidden in partner amendment qualification"); };
try {
  await check("pending dossier gains evidence in the same record without verification", async () => {
    const body = await response();
    assert.equal(body.data.recorded, true); assert.equal(row.id, baseline.id);
    assert.equal(row.evidenceUrl, amendment.evidenceUrl); assert.equal(row.reviewStatus, "PENDING");
    assert.ok(contract.matchingPartnerAmendment(body.data, amendment));
    assert.equal(logs.length, 1); assert.deepEqual(logs[0].metadata.changedFields, ["evidenceUrl"]);
  });
  for (const reviewStatus of ["VERIFIED", "REJECTED", "SUSPENDED"]) {
    await check(reviewStatus + " amendment clears current approval but preserves its full private history", async () => {
      row = { ...row, reviewStatus, reviewedAt: new Date("2026-01-01T12:00:00Z"), reviewedById: "synthetic-reviewer", reviewNote: "Previous synthetic review" };
      const before = structuredClone(row);
      const input = { ...amendment, name: "Changed synthetic provider", region: "Changed synthetic region", traditions: [topic, "synthetic-unapproved-topic"] };
      const body = await response(input);
      assert.equal(row.id, before.id); assert.equal(row.reviewStatus, "PENDING");
      for (const key of ["reviewedAt", "reviewedById", "reviewNote"]) assert.equal(row[key], null);
      assert.deepEqual(row.createdAt, before.createdAt);
      assert.ok(contract.matchingPartnerAmendment(body.data, input));
      assert.deepEqual(logs[0].metadata.changedFields, ["name", "region", "traditions", "evidenceUrl"]);
      assert.deepEqual(logs[0].metadata.previous, { name: before.name, region: before.region, traditions: before.traditions, evidenceUrl: before.evidenceUrl, reviewStatus, reviewedAt: before.reviewedAt.toISOString(), reviewedById: before.reviewedById, reviewNote: before.reviewNote, updatedAt: before.updatedAt.toISOString() });
      assert.equal(logs[0].action, "PUJA_PARTNER_DETAILS_UPDATED"); assert.equal(logs[0].targetId, before.id);
      assert.equal(logs[0].metadata.note, input.note);
    });
  }
  await check("explicit evidence removal invalidates an earlier verification", async () => {
    row.evidenceUrl = amendment.evidenceUrl; row.reviewStatus = "VERIFIED";
    await response({ ...amendment, evidenceUrl: null });
    assert.equal(row.evidenceUrl, null); assert.equal(row.reviewStatus, "PENDING");
  });
  await check("normalization and capability deduplication match the submitted acknowledgement", async () => {
    const input = { ...amendment, name: "  Changed synthetic name  ", traditions: [topic, topic] };
    const body = await response(input);
    assert.equal(row.name, "Changed synthetic name"); assert.deepEqual(row.traditions, [topic]);
    assert.ok(contract.matchingPartnerAmendment(body.data, { ...input, name: row.name, traditions: [topic] }));
  });
  await check("stale edit cannot overwrite a newer dossier", async () => {
    row.updatedAt = new Date("2026-01-03T00:00:00Z"); const before = structuredClone(row);
    await response(amendment, 409); unchanged(before); assert.ok(!calls.some(call => call.method === "updateMany"));
  });
  for (const failure of ["compare-conflict", "serialization-conflict", "audit-failure"]) {
    await check(failure + " is not acknowledged and preserves the record and audit", async () => {
      mode = failure; const before = structuredClone(row);
      await response(amendment, failure === "audit-failure" ? 500 : 409); unchanged(before);
      if (failure === "compare-conflict") assert.ok(!calls.some(call => call.method === "audit"));
    });
  }
  await check("unknown record is not created as a duplicate", async () => { row = null; await response(amendment, 404); unchanged(null); });
  await check("unchanged facts do not reset an existing review", async () => {
    row.reviewStatus = "VERIFIED"; const before = structuredClone(row);
    await response({ ...amendment, evidenceUrl: null }, 422); unchanged(before);
  });
  for (const evidenceUrl of ["http://example.org/proof", "javascript:alert(1)", "https://user:pass@example.org/proof", "https://example.org:444/proof", "https://evidence.local/proof", "not-a-uri"]) {
    await check("invalid evidence reference is refused before persistence: " + evidenceUrl, async () => {
      const before = structuredClone(row); await response({ ...amendment, evidenceUrl }, 422); unchanged(before); assert.equal(calls.length, 0);
    });
  }
  for (const patch of [{ expectedUpdatedAt: "invalid" }, { expectedUpdatedAt: undefined }, { note: "no" }, { traditions: [] }, { action: "VERIFY" }, { reviewStatus: "VERIFIED" }]) {
    await check("malformed or privileged amendment field is refused: " + Object.keys(patch)[0], async () => {
      const before = structuredClone(row); await response({ ...amendment, ...patch }, 422); unchanged(before); assert.equal(calls.length, 0);
    });
  }
  for (const method of ["GET", "POST", "PATCH"]) {
    await check("unauthorized " + method + " does not reveal or mutate a dossier", async () => {
      admin = null; const before = structuredClone(row);
      assert.equal((await route[method](method === "GET" ? undefined : request(amendment, method))).status, 404);
      unchanged(before); assert.equal(calls.length, 0);
    });
  }
  await check("malformed JSON is an actual client failure", async () => { const before = structuredClone(row); await response("{", 400); unchanged(before); });
  await check("original creation remains pending and includes its edit revision", async () => {
    const { name, region, traditions, evidenceUrl } = amendment;
    const result = await route.POST(request({ name, region, traditions, evidenceUrl }, "POST"));
    assert.equal(result.status, 201); const body = await result.json();
    assert.ok(contract.matchingPartnerCreate(body.data.partner, { name, region, traditions, evidenceUrl }));
    assert.equal(body.data.partner.updatedAt, baseline.updatedAt.toISOString());
  });
  await check("manual verification still requires evidence", async () => {
    const before = structuredClone(row);
    await response({ partnerId: row.id, decision: "VERIFIED", expectedUpdatedAt: row.updatedAt.toISOString(), note: "Synthetic review note" }, 422); unchanged(before);
  });
  await check("manual verification remains a separate supported-topic review", async () => {
    row.evidenceUrl = amendment.evidenceUrl;
    const body = await response({ partnerId: row.id, decision: "VERIFIED", expectedUpdatedAt: row.updatedAt.toISOString(), note: "Synthetic independent review" });
    assert.equal(body.data.recorded, true); assert.equal(row.reviewStatus, "VERIFIED");
    assert.equal(logs[0].action, "PUJA_PARTNER_REVIEW");
    assert.equal(body.data.expectedUpdatedAt, amendment.expectedUpdatedAt);
  });
  for (const expectedUpdatedAt of [undefined, "invalid", "2025-01-01T00:00:00Z"]) {
    await check("review requires the exact loaded version: " + String(expectedUpdatedAt), async () => {
      row.evidenceUrl = amendment.evidenceUrl; const before = structuredClone(row);
      await response({ partnerId: row.id, decision: "VERIFIED", note: "Synthetic stale review", expectedUpdatedAt }, expectedUpdatedAt?.startsWith("2025") ? 409 : 422); unchanged(before);
    });
  }
  await check("amendment wins: an older review cannot approve the changed dossier", async () => {
    const staleReview = { partnerId: row.id, decision: "VERIFIED", note: "Synthetic old review", expectedUpdatedAt: row.updatedAt.toISOString() };
    await response(); const afterAmendment = structuredClone(row), auditCount = logs.length;
    await response(staleReview, 409); assert.deepEqual(row, afterAmendment); assert.equal(logs.length, auditCount); assert.equal(row.reviewStatus, "PENDING");
  });
  await check("review wins: an older amendment cannot overwrite the reviewed dossier", async () => {
    row.evidenceUrl = amendment.evidenceUrl;
    await response({ partnerId: row.id, decision: "VERIFIED", note: "Synthetic current review", expectedUpdatedAt: row.updatedAt.toISOString() });
    const reviewed = structuredClone(row), auditCount = logs.length;
    await response({ ...amendment, region: "Changed synthetic region" }, 409);
    assert.deepEqual(row, reviewed); assert.equal(logs.length, auditCount); assert.equal(row.reviewStatus, "VERIFIED");
  });
  for (const failure of ["compare-conflict", "serialization-conflict", "audit-failure"]) {
    await check("review " + failure + " never acknowledges or retains a partial write", async () => {
      row.evidenceUrl = amendment.evidenceUrl; mode = failure; const before = structuredClone(row);
      await response({ partnerId: row.id, decision: "VERIFIED", note: "Synthetic current review", expectedUpdatedAt: row.updatedAt.toISOString() }, failure === "audit-failure" ? 500 : 409); unchanged(before);
    });
  }
  await check("a mismatched or stale server acknowledgement is never accepted", async () => {
    const good = (await response()).data;
    const wrong = [ { ...good, recorded: false }, { ...good, partner: { ...good.partner, id: "other" } },
      ...["name", "region", "traditions", "evidenceUrl", "reviewStatus", "updatedAt"].map(key => ({ ...good, partner: { ...good.partner, [key]: key === "traditions" ? [] : key === "updatedAt" ? amendment.expectedUpdatedAt : "different" } })),
      { recorded: true, partner: { ...good.partner, updatedAt: undefined } } ];
    for (const value of wrong) assert.equal(contract.matchingPartnerAmendment(value, amendment), false);
    assert.ok(contract.matchingPartnerAmendment(good, amendment));
  });
  const hashes = Object.fromEntries([routeFile, contractFile].map(file => [file, createHash("sha256").update(readFileSync(file)).digest("hex")]));
  console.log("PUJA_PARTNER_AMENDMENT_QA=PASS " + JSON.stringify({ cases: results.length, sourceSha256: hashes, results, realProviderAcceptance: false, realDatabaseWrites: 0 }));
} finally { globalThis.fetch = savedFetch; }
