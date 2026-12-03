import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { request } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import { approvedBrand, env, prisma, require, setup } from "./qa-business-white-label-support.mjs";

const domains = require("@/lib/business-integrations/white-label/domains");
const fixture = await setup();
const host = "publication.example.com";
const port = 3108;
let server;
function read(path, authority = host, method = "GET") {
  return new Promise((resolve, reject) => {
    const req = request({ hostname: "127.0.0.1", port, path, method, headers: { host: authority } }, res => {
      res.setEncoding("utf8");
      let body = "";
      res.on("data", chunk => { body += chunk; });
      res.on("end", () => resolve({ status: res.statusCode, body, headers: res.headers }));
    });
    req.setTimeout(8000, () => req.destroy(new Error("Loopback request timed out")));
    req.on("error", reject);
    req.end();
  });
}
try {
  env.B2B_WHITE_LABEL_ENABLED = "true";
  const { brand } = await approvedBrand(fixture, fixture.tenantA, fixture.owner, { name: "Fictional Studio & Co." });
  const proof = await domains.claimR31Domain(fixture.owner.id, fixture.tenantA.id, host);
  const confirmed = await domains.verifyR31Domain(fixture.owner.id, fixture.tenantA.id, proof.claim.id,
    proof.claim.challengeVersion, async () => [[proof.challenge.value]]);
  assert.ok(confirmed.verified);
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    env: { ...process.env, NODE_ENV: "production", B2B_INTEGRATION_ENABLED: "true", B2B_WHITE_LABEL_ENABLED: "true",
      B2B_WHITE_LABEL_PUBLIC_HOSTS: host + "=" + brand.id }, stdio: ["ignore", "inherit", "inherit"]
  });
  let landing;
  for (let i = 0; i < 45; i++) {
    try { landing = await read("/"); break; } catch (error) {
      if (server.exitCode !== null || i === 44) throw error;
      await delay(200);
    }
  }
  assert.equal(landing.status, 200, JSON.stringify({ headers: landing.headers, body: landing.body.slice(0, 180) }));
  assert.ok(landing.body.includes("Fictional Studio &amp; Co."));
  assert.ok(landing.body.includes("Powered by Naksharix"));
  assert.equal(landing.headers["cache-control"], "private, no-store");
  assert.equal((await read("/", host, "HEAD")).body, "");
  for (const path of ["/shop", "/dashboard", "/api/auth/session", "/api/partner-site"]) assert.equal((await read(path)).status, 404);
  assert.equal((await read("/api/partner-site", "localhost")).status, 404);
  await domains.revokeR31Domain(fixture.owner.id, fixture.tenantA.id, proof.claim.id);
  assert.equal((await read("/")).status, 404);
  console.log("PARTNER_HOST_HTTP_PASS: bound name, attribution, headers, HEAD, 5 isolated paths and revoked DNS proof");
} finally {
  if (server && server.exitCode === null && server.signalCode === null) {
    const closed = once(server, "exit");
    server.kill();
    await closed;
  }
  await fixture.cleanup();
  await prisma.$disconnect();
}
