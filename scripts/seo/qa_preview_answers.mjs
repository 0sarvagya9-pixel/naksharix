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
  for (const row of fixtures.rows) {
    const term = row.term.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, " ").trim();
    const key = row.locale + ":" + sha(term);
    if (bindings.get(key) !== sha([row.path, row.heading, row.answerSha256].join("\0"))) {
      assert.fail("Invalid stored lookup for " + row.locale);
    }
    verified++;
    if (!samples.has(row.locale)) samples.set(row.locale, row);
  }
  assert.equal(verified, stored.length);
  for (const row of samples.values()) {
    const response = await fetch(new URL("/search?q=" + encodeURIComponent(row.term), origin), {
      headers: { "Accept-Language": row.locale, "User-Agent": "Googlebot" }, redirect: "error",
    });
    assert.equal(response.status, 200);
    const doc = htmlParser.parse(await response.text());
    const anchors = doc.querySelectorAll("[data-search-results] a");
    assert.ok(anchors.some(a => decodeURIComponent(a.getAttribute("href")) === row.path + "#" + row.anchor &&
      a.getAttribute("lang") === "en"), "Wrong language or destination for " + row.locale);
  }
  console.log(JSON.stringify({ persistedLookups: verified, localesWithVerifiedHttpAnswer: samples.size }));
} finally {
  await db.$disconnect();
}
