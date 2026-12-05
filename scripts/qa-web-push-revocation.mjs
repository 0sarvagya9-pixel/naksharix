import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { sourceLoader } from "./qa-browser-module-loader.mjs";

// Execute the actual subscription handlers against an isolated transactional
// adapter. The barrier reproduces a registration that has acquired its account
// lock but has not committed when the account owner revokes consent. No provider
// is contacted; these are handler/ordering tests, not device-delivery evidence.
const routePath = "app/api/notifications/subscribe/route.ts";
const accountId = "synthetic-push-owner";
const endpoint = "https://fcm.googleapis.com/fcm/send/synthetic-device";
const otherEndpoint = "https://fcm.googleapis.com/fcm/send/synthetic-other-device";
const publicKey = Buffer.from([4, ...Array.from({ length: 64 }, (_, i) => i + 1)]).toString("base64url");
const deferred = () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
};
let rows, user, configReady, schemaReady, sequence, locks, pauseCreate, failCount, nextLockAttempt;
const digest = value => createHash("sha256").update(value).digest("hex");
const matches = (row, where) => Object.entries(where).every(([key, value]) => row[key] === value);
function reset(initial = []) {
  rows = new Map(initial.map(row => [row.id, structuredClone(row)]));
  user = { id: accountId }; configReady = true; schemaReady = true;
  sequence = 0; locks = new Map(); pauseCreate = null; failCount = false; nextLockAttempt = null;
}
function visible(overlay) {
  const view = new Map(rows);
  for (const [id, row] of overlay ?? []) {
    if (row === null) view.delete(id);
    else view.set(id, row);
  }
  return [...view.values()];
}
function adapter(overlay) {
  const save = (id, row) => {
    if (overlay) overlay.set(id, row);
    else if (row === null) rows.delete(id);
    else rows.set(id, row);
  };
  return {
    findUnique: async ({ where }) => visible(overlay).find(row => matches(row, where)) ?? null,
    count: async ({ where }) => {
      if (failCount) throw Error("Synthetic receipt read failure");
      return visible(overlay).filter(row => matches(row, where)).length;
    },
    create: async ({ data }) => {
      if (pauseCreate) { pauseCreate.entered.resolve(); await pauseCreate.release.promise; }
      const row = { id: "synthetic-device-" + (++sequence), ...data };
      save(row.id, row); return row;
    },
    update: async ({ where, data }) => {
      const row = visible(overlay).find(row => matches(row, where));
      if (!row) throw Error("Synthetic missing subscription");
      const changed = { ...row, ...data }; save(row.id, changed); return changed;
    },
    deleteMany: async ({ where }) => {
      const deleted = visible(overlay).filter(row => matches(row, where));
      for (const row of deleted) save(row.id, null);
      return { count: deleted.length };
    }
  };
}
async function lock(transaction, key) {
  if (nextLockAttempt) { nextLockAttempt.resolve(); nextLockAttempt = null; }
  const active = locks.get(key);
  if (active) {
    if (active.owner === transaction) return;
    const waiter = deferred(); active.waiters.push({ transaction, waiter }); await waiter.promise;
  } else locks.set(key, { owner: transaction, waiters: [] });
}
function releaseLocks(transaction) {
  for (const [key, active] of locks) {
    if (active.owner !== transaction) continue;
    const next = active.waiters.shift();
    if (next) { active.owner = next.transaction; next.waiter.resolve(); }
    else locks.delete(key);
  }
}
const prisma = {
  user: { findUnique: async () => ({ emailVerified: new Date("2026-01-01T00:00:00Z"), emailVerifiedAt: null }) },
  get webPushSubscription() { return adapter(); },
  $transaction: async operation => {
    const transaction = Symbol("push-transaction"), overlay = new Map();
    try {
      const result = await operation({
        webPushSubscription: adapter(overlay),
        $queryRaw: async (parts, ...values) => {
          const query = parts.join("?");
          const namespace = query.match(/hashtext\('([^']+)'\)/)?.[1];
          assert.ok(namespace && query.includes("pg_advisory_xact_lock"), "Unsupported adapter query");
          await lock(transaction, namespace + ":" + values[0]); return [];
        }
      });
      for (const [id, row] of overlay) {
        if (row === null) rows.delete(id);
        else rows.set(id, row);
      }
      return result;
    } finally { releaseLocks(transaction); }
  }
};
const load = sourceLoader({
  "@/lib/db": { prisma },
  "@/lib/auth/jwt": { getCurrentUser: async () => user },
  "@/lib/notifications/web-push": { pushSchemaReady: async () => schemaReady },
  "@/lib/notifications/web-push-transport": {
    pushConfiguration: () => configReady ? { publicKey, keyFingerprint: "synthetic-key" } : null,
    pushDigest: (_config, value) => digest(value), sealEndpoint: () => "synthetic-sealed-endpoint"
  },
  "@/lib/security/rate-limit": { sharedRateLimitResponse: async () => null },
  "@/lib/monitoring/logger": { logger: { error() {}, warn() {}, info() {} } }
});
const route = load(routePath);
const { WEB_PUSH_CONSENT_VERSION } = load("lib/notifications/push-contract.ts");
const request = (body, method) => new Request("https://fixture.invalid/api/notifications/subscribe", {
  method, headers: { "content-type": "application/json" }, body: JSON.stringify(body)
});
const subscribe = () => route.POST(request({ endpoint, publicKey, consent: true, consentVersion: WEB_PUSH_CONSENT_VERSION }, "POST"));
const revoke = body => route.DELETE(request(body, "DELETE"));
const own = () => [...rows.values()].filter(row => row.userId === accountId);
const device = (id, userId, value) => ({ id, userId, endpointDigest: digest(value), endpointCiphertext: "synthetic-sealed-endpoint" });
const results = [];
async function check(name, operation) { reset(); await operation(); results.push({ name, status: "PASS" }); }
const savedFetch = globalThis.fetch;
globalThis.fetch = async () => { throw Error("External network forbidden in push revocation qualification"); };
try {
  for (const body of [{ all: true }, { endpoint }]) {
    await check(("all" in body ? "all-device" : "one-device") + " revocation waits for an earlier in-flight registration", async () => {
      const foreign = device("foreign-device", "synthetic-other-owner", otherEndpoint); rows.set(foreign.id, foreign);
      pauseCreate = { entered: deferred(), release: deferred() };
      const registering = subscribe(); await pauseCreate.entered.promise;
      const observed = deferred(); nextLockAttempt = observed;
      const revoking = revoke(body);
      // Old code finishes DELETE while the registration is still uncommitted;
      // corrected code reaches the account lock and waits for that transaction.
      await Promise.race([revoking, observed.promise]);
      pauseCreate.release.resolve();
      const [registered, revoked] = await Promise.all([registering, revoking]);
      assert.equal(registered.status, 200); assert.equal(revoked.status, 200);
      assert.deepEqual((await revoked.json()).data, { revoked: true, registeredDevices: 0 });
      assert.equal(own().length, 0, "A registration already in flight must not survive the later revocation acknowledgement");
      assert.deepEqual(rows.get(foreign.id), foreign, "Another account's subscription must remain unchanged");
    });
  }
  await check("single-device revocation preserves the owner's other device", async () => {
    rows.set("one", device("one", accountId, endpoint)); rows.set("two", device("two", accountId, otherEndpoint));
    const response = await revoke({ endpoint }); assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).data, { revoked: true, registeredDevices: 1 });
    assert.equal(rows.has("one"), false); assert.equal(rows.has("two"), true);
  });
  await check("repeated revocation remains idempotent", async () => {
    await subscribe();
    for (let i = 0; i < 2; i++) assert.deepEqual((await (await revoke({ all: true })).json()).data, { revoked: true, registeredDevices: 0 });
    assert.equal(own().length, 0);
  });
  await check("fresh explicit consent after revocation can register again", async () => {
    await subscribe(); await revoke({ all: true }); assert.equal(own().length, 0);
    assert.equal((await subscribe()).status, 200); assert.equal(own().length, 1);
  });
  await check("all-device revocation works when sending configuration is unavailable", async () => {
    rows.set("one", device("one", accountId, endpoint)); configReady = false;
    const response = await revoke({ all: true }); assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).data, { revoked: true, registeredDevices: 0 }); assert.equal(own().length, 0);
  });
  await check("failed receipt read rolls back revocation and does not acknowledge success", async () => {
    const before = device("one", accountId, endpoint); rows.set(before.id, before); failCount = true;
    assert.equal((await revoke({ all: true })).status, 500); assert.deepEqual(rows.get(before.id), before);
  });
  for (const [name, configure, body, status] of [
    ["signed-out", () => { user = null; }, { all: true }, 401],
    ["missing registry", () => { schemaReady = false; }, { all: true }, 503],
    ["missing endpoint configuration", () => { configReady = false; }, { endpoint }, 409],
    ["unsupported endpoint", () => {}, { endpoint: "https://example.invalid/device" }, 422],
    ["extra field", () => {}, { all: true, userId: "synthetic-other-owner" }, 422]
  ]) {
    await check(name + " cannot revoke another or unconfirmed registry", async () => {
      const before = device("one", accountId, endpoint); rows.set(before.id, before); configure();
      assert.equal((await revoke(body)).status, status); assert.deepEqual(rows.get(before.id), before);
    });
  }
  console.log("WEB_PUSH_REVOCATION_QA=PASS " + JSON.stringify({
    cases: results.length, sourceSha256: createHash("sha256").update(readFileSync(routePath)).digest("hex"),
    results, actualHandlers: true, persistence: "isolated transactional adapter", realDatabaseWrites: 0, externalSends: 0,
    deviceDeliveryAcceptance: false
  }));
} finally { globalThis.fetch = savedFetch; }
