import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import Module, { createRequire } from "node:module";
import { createHash } from "node:crypto";

const require = createRequire(import.meta.url), ts = require("typescript"), resolve = Module._resolveFilename, load = Module._load;
const state = { user: null, admin: null, ready: true, rate: false, calls: [], database: [], corruptLogo: false };
const env = { B2B_INTEGRATION_ENABLED: "true", B2B_WHITE_LABEL_ENABLED: "true", ADMIN_EMAIL: "", JWT_SECRET: "synthetic-route-test-only-not-a-production-secret" };
const owner = { id: "owner", email: "owner@example.invalid", role: "USER" }, admin = { id: "admin", email: "admin@example.invalid", role: "SUPER_ADMIN" };
const bytes = Buffer.from("synthetic-private-normalized-png"), checksum = createHash("sha256").update(bytes).digest("hex");
const expiry = new Date(Date.now() + 86400000).toISOString();
const brand = { id: "brand", tenantId: "tenant", assetHash: checksum, status: "DRAFT" };
const asset = { tenantId: "tenant", sha256: checksum, bytes, size: bytes.length, mimeType: "image/png" };
const db = {
  $queryRaw: async (...args) => { state.database.push({ method: "$queryRaw", args }); return [{ ready: state.ready }]; },
  user: { count: async () => 2 },
  businessTenant: { findMany: async args => { state.database.push({ method: "tenants", args }); return [{ id: "tenant", displayName: "Synthetic", status: "ACTIVE", contractExpiresAt: expiry, r31Brands: [brand], r31ReportGrants: [], r31Domains: [], r31Previews: [] }]; } },
  r31BrandProfile: { findFirst: async args => { state.database.push({ method: "logo", args }); if (args.where.id !== "brand" || args.where.tenant && args.where.tenant.ownerUserId !== "owner") return null; return { ...brand, asset: { ...asset, ...(state.corruptLogo ? { bytes: Buffer.from("corrupt") } : {}) } }; } }
};
const call = (name, result) => async (...args) => { state.calls.push({ name, args }); return typeof result === "function" ? result(args) : result; };
const brands = {
  r31BrandSelect: { id: true, tenantId: true, assetHash: true, status: true }, r31GrantSelect: { id: true, tenantId: true },
  createR31Brand: call("create", { ...brand }), approveR31Brand: call("approve", { ...brand, status: "APPROVED" }), grantR31Reports: call("grant", { id: "grant", tenantId: "tenant" }),
  revokeR31Brand: call("revokeBrand", args => ({ revoked: true, tenantId: args[1], profileId: args[2] })), revokeR31Grant: call("revokeGrant", args => ({ revoked: true, tenantId: args[1], grantId: args[2] }))
};
const domains = {
  r31DomainSelect: { id: true, tenantId: true, hostname: true }, claimR31Domain: call("claim", { customHostActive: false, claim: { id: "claim", tenantId: "tenant" }, challenge: { value: "synthetic-once" } }),
  rotateR31DomainChallenge: call("rotate", { customHostActive: false }), verifyR31Domain: call("verify", { verified: false, customHostActive: false, claim: { id: "claim", tenantId: "tenant" } }), revokeR31Domain: call("revokeDomain", args => ({ revoked: true, tenantId: args[1], claimId: args[2] }))
};
const previews = {
  r31PreviewSelect: { id: true, tenantId: true, status: true, checksum: true }, createR31Preview: call("preview", { preview: { id: "preview", tenantId: "tenant" }, replayed: false }),
  reviewR31Preview: call("review", { id: "preview", tenantId: "tenant", checksum }), revokeR31Preview: call("revokePreview", args => ({ revoked: true, tenantId: args[1], previewId: args[2] })),
  readR31Preview: call("read", { bytes: Uint8Array.from(Buffer.from("%PDF-synthetic")), id: "preview", checksum, size: 14, kind: "SYNTHETIC" })
};
let externalRequests = 0; globalThis.fetch = async () => { externalRequests++; throw Error("NO_EXTERNAL_TRANSPORT"); };
Module._resolveFilename = function(name, ...args) { return resolve.call(this, name.startsWith("@/") ? path.resolve(name.slice(2)) : name, ...args); };
Module._load = function(name, ...args) {
  if (name === "server-only") return {};
  if (name === "@/lib/db") return { prisma: db };
  if (name === "@/lib/env") return { env };
  if (name === "@/lib/auth/jwt") return { getCurrentUser: async () => state.user };
  if (name === "@/lib/auth/roles") return { getAdminApiUser: async () => state.admin };
  if (name === "@/lib/security/rate-limit") return { sharedRateLimitResponse: async (...args) => { state.calls.push({ name: "quota", args }); return state.rate ? new Response("{}", { status: 429 }) : null; } };
  if (name === "@/lib/monitoring/logger") return { logger: { error() {} } };
  if (name === "@/lib/business-integrations/white-label/brands") return brands;
  if (name === "@/lib/business-integrations/white-label/domains") return domains;
  if (name === "@/lib/business-integrations/white-label/previews") return previews;
  if (name === "@/lib/business-integrations/white-label/assets") return { r31Hash: value => createHash("sha256").update(value).digest("hex") };
  return load.call(this, name, ...args);
};
require.extensions[".ts"] = (module, file) => module._compile(ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, file);
const route = require("@/app/api/business-branding/route"), adminRoute = require("@/app/api/admin/business-branding/route"), previewRoute = require("@/app/api/business-branding/previews/route"), fileRoute = require("@/app/api/business-branding/previews/[id]/route"), logoRoute = require("@/app/api/business-branding/logos/[id]/route");
const request = (body, headers = {}) => new Request("http://localhost/api/business-branding", { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
const context = id => ({ params: Promise.resolve({ id }) });
const clear = () => { state.calls = []; state.database = []; };
const passed = [];
async function test(name, run) { clear(); await run(); passed.push(name); console.log("BRANDING_ROUTES_PASS", name); }
function privateHeaders(response) { assert.equal(response.headers.get("cache-control"), "private, no-store"); assert.equal(response.headers.get("x-content-type-options"), "nosniff"); assert.match(response.headers.get("x-robots-tag"), /noindex/); }
const ownerAction = { action: "domain-claim", tenantId: "tenant", hostname: "brand.example.com" };
const previewInput = { kind: "SYNTHETIC", tenantId: "tenant", profileId: "brand", requestId: "12345678-1234-4123-8123-123456789abc", reportSlug: "premium-kundli", language: "hi" };
for (const [name, run] of [
  ["owner GET", () => route.GET()], ["owner POST", () => route.POST(request(ownerAction))], ["preview POST", () => previewRoute.POST(request(previewInput))],
  ["private PDF", () => fileRoute.GET(new Request("http://localhost"), context("preview"))], ["private logo", () => logoRoute.GET(new Request("http://localhost"), context("brand"))]
]) await test(name + " authenticates before database or mutation", async () => { const response = await run(); assert.equal(response.status, 401); privateHeaders(response); assert.equal(state.database.length, 0); assert.equal(state.calls.length, 0); });
await test("admin routes reject an unprivileged session before database", async () => { state.admin = { ...owner, role: "ADMIN" }; for (const response of [await adminRoute.GET(), await adminRoute.POST(request({ action: "grant-revoke", tenantId: "tenant", grantId: "grant", confirmed: true }))]) { assert.equal(response.status, 403); privateHeaders(response); } assert.equal(state.database.length, 0); assert.equal(state.calls.length, 0); state.admin = null; });
state.user = owner;
await test("owner registry uses tenant ownership and safe selected metadata", async () => { const response = await route.GET(); privateHeaders(response); const data = (await response.json()).data; assert.equal(data.enabled, true); assert.deepEqual(state.database.find(row => row.method === "tenants").args.where, { ownerUserId: "owner" }); assert.equal("r31Brands" in data.tenants[0], false); assert.deepEqual(data.tenants[0].brands, [brand]); const select = state.database.find(row => row.method === "tenants").args.select; assert.equal("bytes" in select.r31Previews.select, false); assert.equal("challengeHash" in select.r31Domains.select, false); assert.equal("bytes" in select.r31Brands.select, false); });
await test("missing schema fails closed before service dispatch", async () => { state.ready = false; const response = await route.POST(request(ownerAction)); assert.equal(response.status, 503); privateHeaders(response); assert.equal(state.calls.length, 0); state.ready = true; });
await test("owner cannot submit approval or unknown privilege fields", async () => { for (const input of [{ action: "brand-approve", tenantId: "tenant", profileId: "brand", assetHash: checksum, licenceReference: "SYNTHETIC", licenceReviewed: true, attributionConfirmed: true }, { ...ownerAction, ownerUserId: "other", admin: true }]) { const response = await route.POST(request(input)); assert.equal(response.status, 422); } assert.equal(state.calls.some(row => row.name !== "quota"), false); });
await test("bounded JSON rejects oversized declared and streamed bodies", async () => { assert.equal((await route.POST(request(ownerAction, { "content-length": "1450001" }))).status, 413); const body = new Request("http://localhost", { method: "POST", headers: { "Content-Type": "application/json" }, body: "x".repeat(1450001) }); assert.equal((await route.POST(body)).status, 413); assert.equal(state.calls.some(row => row.name !== "quota"), false); });
await test("shared quota prevents owner mutation dispatch", async () => { state.rate = true; assert.equal((await route.POST(request(ownerAction))).status, 429); assert.deepEqual(state.calls.map(row => row.name), ["quota"]); state.rate = false; });
await test("owner action passes current actor and exact validated hostname", async () => { const response = await route.POST(request(ownerAction)); const data = (await response.json()).data; assert.equal(data.action, "domain-claim"); assert.equal(data.tenantId, "tenant"); assert.equal(data.customHostActive, false); assert.deepEqual(state.calls.find(row => row.name === "claim").args, ["owner", "tenant", "brand.example.com"]); });
await test("negative DNS receipt stays negative and does not claim activation", async () => { const response = await route.POST(request({ action: "domain-verify", tenantId: "tenant", claimId: "claim", challengeVersion: 3 })); const data = (await response.json()).data; assert.equal(data.verified, false); assert.equal(data.customHostActive, false); assert.deepEqual(state.calls.find(row => row.name === "verify").args, ["owner", "tenant", "claim", 3]); });
for (const flag of ["B2B_INTEGRATION_ENABLED", "B2B_WHITE_LABEL_ENABLED"]) await test(flag + " denies new work while permitting revocation", async () => { env[flag] = "false"; assert.equal((await route.POST(request(ownerAction))).status, 503); assert.equal((await previewRoute.POST(request(previewInput))).status, 503); const response = await route.POST(request({ action: "domain-revoke", tenantId: "tenant", claimId: "claim", confirmed: true })); assert.equal(response.status, 200); assert.equal((await response.json()).data.revoked, true); assert.equal(state.calls.some(row => ["claim", "preview"].includes(row.name)), false); env[flag] = "true"; });
await test("preview dispatch is explicit and private with a created receipt", async () => { const response = await previewRoute.POST(request(previewInput)); assert.equal(response.status, 201); privateHeaders(response); assert.deepEqual(state.calls.find(row => row.name === "preview").args, ["owner", previewInput]); });
await test("private PDF ignores caller privilege parameters", async () => { const response = await fileRoute.GET(new Request("http://localhost/api/business-branding/previews/preview?admin=true"), context("preview")); assert.equal(response.status, 200); privateHeaders(response); assert.deepEqual(state.calls.find(row => row.name === "read").args, ["owner", "preview", false]); assert.equal(response.headers.get("content-type"), "application/pdf"); assert.equal(response.headers.get("x-content-sha256"), checksum); assert.match(response.headers.get("content-disposition"), /^inline; filename="[a-z-]+\.pdf"$/); });
await test("private logo enforces owner filter and validates bytes", async () => { const response = await logoRoute.GET(new Request("http://localhost"), context("brand")); assert.equal(response.status, 200); privateHeaders(response); assert.deepEqual(state.database.find(row => row.method === "logo").args.where, { id: "brand", tenant: { ownerUserId: "owner" } }); assert.equal(response.headers.get("content-type"), "image/png"); assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes); state.corruptLogo = true; assert.equal((await logoRoute.GET(new Request("http://localhost"), context("brand"))).status, 503); state.corruptLogo = false; });
await test("private logo foreign owner is concealed", async () => { state.user = { ...owner, id: "foreign" }; assert.equal((await logoRoute.GET(new Request("http://localhost"), context("brand"))).status, 404); state.user = owner; });
state.admin = admin;
await test("strict owner-admin can inspect with the service admin boundary", async () => { const response = await fileRoute.GET(new Request("http://localhost"), context("preview")); assert.equal(response.status, 200); assert.deepEqual(state.calls.find(row => row.name === "read").args, ["admin", "preview", true]); });
await test("admin approval binds exact hash reference and current administrator", async () => { const input = { action: "brand-approve", tenantId: "tenant", profileId: "brand", assetHash: checksum, licenceReference: "SYNTHETIC-LICENCE", licenceReviewed: true, attributionConfirmed: true }; const response = await adminRoute.POST(request(input)); assert.equal(response.status, 200); privateHeaders(response); assert.deepEqual(state.calls.find(row => row.name === "approve").args, ["admin", input]); });
await test("admin approval cannot omit acknowledgement or override actor", async () => { for (const input of [{ action: "preview-review", tenantId: "tenant", previewId: "preview", checksum, contentAndBrandReviewed: false }, { action: "preview-revoke", tenantId: "tenant", previewId: "preview", confirmed: true, adminId: "foreign" }]) assert.equal((await adminRoute.POST(request(input))).status, 422); assert.equal(state.calls.some(row => row.name !== "quota"), false); });
await test("disabled feature still allows owner-admin revocation", async () => { env.B2B_WHITE_LABEL_ENABLED = "false"; const response = await adminRoute.POST(request({ action: "preview-revoke", tenantId: "tenant", previewId: "preview", confirmed: true })); assert.equal(response.status, 200); assert.deepEqual(state.calls.find(row => row.name === "revokePreview").args, ["admin", "tenant", "preview"]); env.B2B_WHITE_LABEL_ENABLED = "true"; });
assert.equal(externalRequests, 0);
const result = { result: "BRANDING_ROUTES_PASS", passed: passed.length, cases: passed, externalRequests, scope: "Actual route modules, strict schemas, bounded JSON reader, response headers and owner-admin helper; isolated auth, ORM, quota and service adapters. Real database/rendering qualification is separate." };
if (process.env.R31_ROUTES_OUTPUT) writeFileSync(process.env.R31_ROUTES_OUTPUT, JSON.stringify(result, null, 2)); console.log(JSON.stringify(result));
