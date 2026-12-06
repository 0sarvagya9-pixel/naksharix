/** Check the compiled preview against the separately attested alias manifest. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import htmlParser from "next/dist/compiled/node-html-parser/index.js";

const sha = value => createHash("sha256").update(value).digest("hex");

export async function verifyRedirectSourceSearch(base, output) {
  const origin = new URL(base);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname));
  const raw = readFileSync(new URL("../../docs/seo-redirect-alias-sources.json", import.meta.url));
  const manifest = JSON.parse(raw);
  const destinations = new Map(), rows = [];
  async function get(path, locale) {
    const cookie = ["en", "hi", "hinglish"].includes(locale)
      ? `naksharix-language=${locale}` : `naksharix-preview-language=${locale}`;
    const response = await fetch(new URL(path, origin), { redirect: "error",
      headers: { Cookie: cookie, "Accept-Language": locale }, signal: AbortSignal.timeout(30_000) });
    assert.equal(response.status, 200, path);
    const html = await response.text();
    return { dom: htmlParser.parse(html), sha256: sha(html), http: response.status };
  }
  for (const source of manifest.rows) {
    const query = source.query ?? (source.family === "tarot-card" ? `tarot ${source.label}` : source.label);
    const receipt = { family: source.family, locale: source.locale, label: source.label,
      normalized: source.normalized, topic: source.topic, query, href: source.href };
    try {
      const search = await get("/search?" + new URLSearchParams({ q: query }), source.locale);
      const link = search.dom.querySelectorAll("[data-search-results] a").find(item => item.getAttribute("href") === source.href);
      assert.ok(link, `${source.locale}: ${query}`);
      assert.ok(search.dom.querySelector('meta[name="robots"]')?.getAttribute("content")?.includes("noindex"));
      const sourceLabel = link.querySelector(`p[lang="${source.locale}"]`);
      assert.equal(sourceLabel?.text.trim(), source.label);
      assert.equal(sourceLabel.getAttribute("dir"), "auto");
      const heading = link.querySelector("h3")?.text.trim();
      assert.ok(heading);
      const [path, fragment] = source.href.split("#");
      const key = `${source.locale}:${path}`;
      if (!destinations.has(key)) destinations.set(key, await get(path, source.locale));
      const destination = destinations.get(key);
      const canonical = destination.dom.querySelector('link[rel="canonical"]')?.getAttribute("href");
      assert.equal(new URL(canonical).pathname, path);
      const target = destination.dom.getElementById(fragment);
      assert.ok(target, source.href);
      if (source.family === "tarot-card") {
        assert.equal(target.closest("details")?.querySelector("summary")?.text.trim(), heading);
        for (const answer of target.querySelectorAll("dd")) assert.ok(link.text.includes(answer.text.trim()));
      } else {
        assert.equal(target.querySelector("th")?.text.trim().toLowerCase(), source.target);
        const ranges = target.querySelectorAll("td").map(cell => cell.text.trim()).filter(text => text !== "—");
        if (source.paksha === "shukla") {
          assert.ok(link.text.includes("156°–168°"));
          assert.ok(!link.text.includes("336°–348°"));
        } else for (const range of ranges) assert.ok(link.text.includes(range), `${query}: ${range}`);
      }
      Object.assign(receipt, { status: "pass", http: search.http, destinationHTTP: destination.http,
        canonical, searchSHA256: search.sha256, destinationSHA256: destination.sha256,
        heading, answerText: link.text.trim(), targetText: target.text.trim(), answerLocale: link.getAttribute("lang"), sourceLabelRendered: true });
    } catch (error) {
      Object.assign(receipt, { status: "fail", reason: error.message });
    }
    rows.push(receipt);
  }
  const failed = rows.filter(row => row.status !== "pass");
  const report = { checkedAt: new Date().toISOString(), environment: "loopback compiled language preview",
    manifestSHA256: sha(raw), total: rows.length, passed: rows.length - failed.length, rows };
  if (output) writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
  console.log("ATTESTED_ALIAS_HTTP=" + JSON.stringify({ ...report, rows: failed }));
  assert.equal(failed.length, 0, "Every admitted alias needs its actual matching destination text");
  return report;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await verifyRedirectSourceSearch(process.argv[2], process.argv[3]);
}
