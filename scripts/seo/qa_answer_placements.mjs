/** Check source answer placements through the running search page and its destination HTML. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import htmlParser from "next/dist/compiled/node-html-parser/index.js";

const inventory = JSON.parse(readFileSync(process.argv[2], "utf8"));
const origin = new URL(process.argv[3]);
assert.ok(origin.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname));
if (process.argv[4] === "--guide-aliases") {
  await verifyGuideAliases();
  process.exit(0);
}
const rows = inventory.answerPlacements.filter(row => !process.argv[4] || new RegExp(process.argv[4]).test(row.path));
assert.ok(rows.length && new Set(rows.map(r => r.path + "#" + r.anchor)).size === rows.length);
const pages = new Map();
async function html(path) {
  const response = await fetch(new URL(path, origin), { headers: { "User-Agent": "Googlebot" }, redirect: "error" });
  assert.equal(response.status, 200, path);
  return htmlParser.parse(await response.text());
}

for (const path of new Set(rows.map(row => row.path))) {
  const page = await html(path);
  const canonical = page.querySelector('link[rel=canonical]')?.getAttribute("href");
  assert.equal(new URL(canonical).pathname, path);
  assert.doesNotMatch(page.querySelector('meta[name=robots]')?.getAttribute("content") ?? "", /noindex/i);
  pages.set(path, page);
}

const sha = value => createHash("sha256").update(value).digest("hex");
let verified = 0;
for (const row of rows) {
  const target = pages.get(row.path).getElementById(row.anchor);
  assert.ok(target, row.path + "#" + row.anchor);
  const container = /^H[1-6]$/.test(target.tagName) ? target.parentNode : target;
  assert.equal(container.querySelector("h2,h3,dt")?.text.trim(), row.text);
  assert.equal(sha(container.querySelector("p,dd")?.text.trim()), row.answerSha256, row.text);
  const search = await html("/search?q=" + encodeURIComponent(row.text));
  const matches = search.querySelectorAll("[data-search-results] a").filter(link =>
    decodeURIComponent(link.getAttribute("href")) === row.path + "#" + row.anchor);
  assert.equal(matches.length, 1, row.text);
  assert.equal(matches[0].getAttribute("lang"), row.locale);
  assert.ok(matches[0].text.includes(container.querySelector("p,dd").text.trim()), row.text);
  verified++;
}
console.log(JSON.stringify({ localCanonicalPages: pages.size, exactDestinationHashes: verified, siteSearchAnswers: verified }));


async function verifyGuideAliases() {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const active = inventory.guideAliases.filter(alias => !alias.validFrom || (alias.validFrom <= today && today <= alias.validThrough));
  for (const alias of active) {
    const result = await html("/search?q=" + encodeURIComponent(alias.text));
    const links = result.querySelectorAll("[data-search-results] a").map(item => item.getAttribute("href"));
    assert.ok(links.includes(alias.path), alias.text);
  }
  const calendar = await html("/puja-calendar");
  const link = calendar.querySelector('a[href^="#observance-"]');
  assert.ok(link && calendar.getElementById(link.getAttribute("href").slice(1)));
  console.log(JSON.stringify({ sourceAliasesWithHttpResults: active.length, nextObservanceAnchor: "pass" }));
}
