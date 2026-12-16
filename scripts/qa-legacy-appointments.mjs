import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { sourceLoader } from "./qa-browser-module-loader.mjs";

// Actual HTTP handlers and response helpers; identity and persistence are
// isolated. No real practitioner, booking, payment, message or network call.
const file = "app/api/appointments/route.ts";
const args = process.argv.slice(2);
assert.ok(!args.length || (args.length === 2 && args[0] === "--baseline" && /^[a-f0-9]{40}$/.test(args[1])));
const baseline = args[1];
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
let user = { id: "synthetic-customer", role: "USER" }, authFailure = false;
const writes = [], results = [];
const seams = {
  "@/lib/auth/jwt": { getCurrentUser: async () => { if (authFailure) throw Error("Synthetic identity failure"); return user; } },
  "@/lib/db": { prisma: { appointment: { create: async ({ data }) => { writes.push(data); return { id: "synthetic-legacy-write", ...data }; } } } },
  "@/lib/monitoring/logger": { logger: { error() {}, warn() {}, info() {} } }
};
const payload = { astrologerId: "demo-vedic-acharya", mode: "CHAT", scheduledAt: "2090-01-01T10:00:00Z", durationMins: 30 };
const request = (body = payload, contentType = "application/json") => new Request("https://fixture.invalid/api/appointments", {
  method: "POST", headers: { "content-type": contentType }, body: typeof body === "string" ? body : JSON.stringify(body)
});
async function check(name, run) { await run(); results.push({ name, status: "PASS" }); }
const savedFetch = globalThis.fetch;
globalThis.fetch = async () => { throw Error("No external network allowed in legacy appointment qualification"); };
try {
  if (baseline) {
    const original = execFileSync("git", ["show", baseline + ":" + file]);
    assert.equal(digest(original), "e225947d817145117e95fd5764da5c508515e91b87a8ee2742aed040ce6bc54a");
    const old = sourceLoader(seams, { baseline, baselineFiles: [file] })(file);
    await check("baseline: demo receives a fabricated 201 without persistence", async () => {
      const response = await old.POST(request());
      assert.equal(response.status, 201);
      assert.match((await response.json()).data.appointment.id, /^demo-\d+$/);
      assert.equal(writes.length, 0);
    });
    await check("baseline: arbitrary legacy provider reaches create without canonical slot checks", async () => {
      const response = await old.POST(request({ ...payload, astrologerId: "synthetic-unverified-provider" }));
      assert.equal(response.status, 201);
      assert.equal(writes.length, 1);
      assert.equal(writes[0].astrologerId, "synthetic-unverified-provider");
      writes.length = 0;
    });
  }
  const current = sourceLoader(seams)(file);
  for (const id of ["demo-vedic-acharya", "demo-tarot-meera", "demo-panchang-rishi", "synthetic-unverified-provider"]) {
    await check("retired identity cannot produce an appointment: " + id, async () => {
      const response = await current.POST(request({ ...payload, astrologerId: id }));
      assert.equal(response.status, 410);
      const body = await response.json();
      assert.equal(body.data, undefined);
      assert.deepEqual(body.details, { code: "LEGACY_APPOINTMENTS_RETIRED", bookingPath: "/astrologers", bookingApiPath: "/api/consultation-bookings", appointmentCreated: false });
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(response.headers.get("x-content-type-options"), "nosniff");
      assert.equal(writes.length, 0);
    });
  }
  for (const body of ["{malformed", "", { astrologerProfileId: "synthetic-profile", slotId: "synthetic-slot" }]) {
    await check("retired endpoint does not consume or forward request body " + JSON.stringify(body), async () => {
      const input = request(body);
      assert.equal((await current.POST(input)).status, 410);
      assert.equal(input.bodyUsed, false);
      assert.equal(writes.length, 0);
    });
  }
  await check("anonymous caller remains unauthorized", async () => {
    user = null;
    const response = await current.POST(request());
    assert.equal(response.status, 401);
    assert.equal((await response.json()).data, undefined);
    assert.equal(writes.length, 0);
  });
  await check("admin cannot activate the retired write path", async () => {
    user = { id: "synthetic-admin", role: "SUPER_ADMIN" };
    assert.equal((await current.POST(request())).status, 410);
    assert.equal(writes.length, 0);
  });
  await check("identity failure is not reported as successful retirement or creation", async () => {
    authFailure = true;
    const response = await current.POST(request());
    assert.equal(response.status, 500);
    assert.equal((await response.json()).data, undefined);
    assert.equal(writes.length, 0);
  });
  console.log("LEGACY_APPOINTMENTS_QA=PASS " + JSON.stringify({ sourceSha256: digest(readFileSync(file)), baseline: baseline || null, baselineCases: baseline ? 2 : 0, currentCases: results.length - (baseline ? 2 : 0), results, realBookings: 0, realProviderAcceptance: false }));
} finally {
  globalThis.fetch = savedFetch;
}
