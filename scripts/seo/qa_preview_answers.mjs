/** Verify each recorded preview mapping against Postgres, then exercise a search request per locale. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import htmlParser from "next/dist/compiled/node-html-parser/index.js";

const fixtures = JSON.parse(readFileSync(process.argv[2], "utf8"));
const origin = new URL(process.argv[3]);
assert.ok(origin.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname));
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(process.env.DATABASE_URL).hostname));
const db = new PrismaClient();
const sha = text => createHash("sha256").update(text).digest("hex");
let verified = 0;
try {
  const stored = await db.$queryRaw`SELECT "key", "locale", "target" FROM "PreviewAnswerAlias" WHERE "revision"=${fixtures.revision}`;
  const bindings = new Map(stored.map(r => [r.locale + ":" + r.key, r.target]));
  const samples = new Map();
  const destinations = new Map();
  const added = [];
  for (const row of fixtures.rows) {
    const term = row.term.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, " ").trim();
    const key = row.locale + ":" + sha(term);
    const target = row.answerSha256 ? [row.path, row.heading, row.answerSha256] : [row.path, row.heading];
    if (bindings.get(key) !== sha(target.join("\0"))) {
      assert.fail("Invalid stored lookup for " + row.locale);
    }
    verified++;
    if (!samples.has(row.locale)) samples.set(row.locale, row);
    if (!row.anchor && !destinations.has(row.path)) destinations.set(row.path, row);
    if (row.verifyHttp) added.push(row);
  }
  assert.equal(verified, stored.length);
  for (const row of new Set([...samples.values(), ...destinations.values(), ...added])) {
    const response = await fetch(new URL("/search?q=" + encodeURIComponent(row.term), origin), {
      headers: { "Accept-Language": row.locale, "User-Agent": "Googlebot" }, redirect: "error",
    });
    assert.equal(response.status, 200);
    const doc = htmlParser.parse(await response.text());
    const anchors = doc.querySelectorAll("[data-search-results] a");
    const target = row.anchor ? row.path + "#" + row.anchor : row.path;
    const expectedLanguage = row.anchor ? "en" : row.locale === "hi" ? "hi" : row.locale === "hinglish" ? "hi-Latn" : "en";
    assert.ok(anchors.some(a => decodeURIComponent(a.getAttribute("href")) === target &&
      a.getAttribute("lang") === expectedLanguage), "Wrong language or destination for " + row.locale);
  }
  for (const path of destinations.keys()) {
    const response = await fetch(new URL(path, origin), { headers: { "User-Agent": "Googlebot" }, redirect: "error" });
    assert.equal(response.status, 200, path);
    const doc = htmlParser.parse(await response.text());
    assert.ok(doc.querySelector("h1")?.text.trim(), path);
    if (path.startsWith("/nakshatra/")) {
      assert.match(doc.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "", /\bnoindex\b/);
      assert.equal(new URL(doc.querySelector('link[rel="canonical"]').getAttribute("href")).pathname, path);
    }
  }
  console.log(JSON.stringify({ persistedLookups: verified, localesWithVerifiedHttpAnswer: samples.size,
    verifiedTopicLandingPages: destinations.size, verifiedAddedSearchQueries: added.length }));
} finally {
  await db.$disconnect();
}
