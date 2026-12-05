/** Verify source-backed names against the compiled search page and actual destinations. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import htmlParser from "next/dist/compiled/node-html-parser/index.js";
import { sourceLoader } from "../qa-browser-module-loader.mjs";

const digest = value => createHash("sha256").update(value).digest("hex");
const read = name => JSON.parse(readFileSync(new URL(`../../docs/${name}`, import.meta.url), "utf8"));

export async function verifySourceTitleSearch(base, output) {
  const origin = new URL(base);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname), "Compiled checks stay on loopback");
  const literal = read("seo-reference-title-sources.json");
  const adjudicated = read("seo-adjudicated-festival-sources.json");
  const educational = read("seo-puja-drekkana-sources.json");
  const load = sourceLoader({});
  const { nextTwoYearsPujaCalendar } = load("lib/puja/observances.ts");
  const { festivalHindi } = load("lib/seo-seasonal.ts");
  const events = nextTwoYearsPujaCalendar().events;
  const rows = literal.rows.map(row => {
    const entry = { ...row, query: row.family === "tarot-card" ? `tarot ${row.label}` : row.label };
    if (row.family === "tarot-card") entry.href = `/tarot#tarot-card-${row.target}`;
    else if (row.family === "rashi") entry.href = `/horoscope/${row.target}`;
    else if (row.family === "nakshatra") entry.href = `/nakshatra/${row.target}`;
    else if (row.family === "graha") entry.href = `/transits#lunar-node-${row.target}`;
    else if (row.family === "tithi") entry.href = `/panchang#panchang-tithi-${row.target}`;
    else if (row.family === "festival") {
      const event = events.find(event => event.name === row.target ||
        (row.target === "Ram Navami Puja" && event.name === "Ram Navami Puja (Smarta)"));
      assert.ok(event, `No current reference date for ${row.target}`);
      entry.href = `${row.locale === "hi" ? "/hi" : ""}/festival-calendar#observance-${event.id}`;
      entry.heading = row.locale === "hi" ? festivalHindi[event.name] : event.name;
      entry.date = event.date;
    } else assert.fail(`Unexpected family ${row.family}`);
    return entry;
  });
  rows.push(...adjudicated.rows.map(row => ({ ...row, family: "adjudicated-festival", query: row.label })));
  rows.push(...educational.bindings.map(row => ({ ...row, family: row.topic.split(":")[0],
    label: row.sourceTitle, query: row.sourceTitle, href: row.target })));

  async function get(path, locale) {
    const cookie = ["en", "hi", "hinglish"].includes(locale)
      ? `naksharix-language=${locale}` : `naksharix-preview-language=${locale}`;
    const response = await fetch(new URL(path, origin), { redirect: "error",
      headers: { Cookie: cookie, "Accept-Language": locale }, signal: AbortSignal.timeout(30_000) });
    assert.equal(response.status, 200, `${locale} ${path}`);
    const html = await response.text();
    return { dom: htmlParser.parse(html), sha256: digest(html), http: response.status };
  }

  // Reference sections are authored in English; explicit Hindi festival pages use Hindi.
  const destinations = new Map();
  for (const path of new Set(rows.map(row => row.href.split("#")[0]))) {
    destinations.set(path, await get(path, path.startsWith("/hi/") ? "hi" : "en"));
  }
  const results = [];
  let cursor = 0;
  async function worker() {
    while (cursor < rows.length) {
      const row = rows[cursor++];
      const receipt = { family: row.family, locale: row.locale, label: row.label,
        normalized: row.normalized, topic: row.topic, query: row.query, href: row.href };
      try {
        const search = await get("/search?" + new URLSearchParams({ q: row.query }), row.locale);
        const links = search.dom.querySelectorAll("[data-search-results] a");
        const link = links.find(link => link.getAttribute("href") === row.href);
        assert.ok(link, `Missing exact search destination ${row.locale}: ${row.query} → ${row.href}`);
        assert.ok(search.dom.querySelector('meta[name="robots"]')?.getAttribute("content")?.includes("noindex"));
        const heading = link.querySelector("h3")?.text.trim();
        assert.ok(heading, "A result needs a real visible heading");
        if (row.heading) assert.equal(heading, row.heading);
        const sourceLabel = link.querySelector(`p[lang="${row.locale}"]`);
        if (sourceLabel) assert.equal(sourceLabel.text.trim(), row.label);
        const [path, fragment] = row.href.split("#");
        const destination = destinations.get(path);
        const canonical = destination.dom.querySelector('link[rel="canonical"]')?.getAttribute("href");
        assert.equal(new URL(canonical).pathname, path);
        // Next streams some route contents after the initial main wrapper. The
        // complete response still contains one actual h1, outside that wrapper
        // until the browser applies the stream. Browser cases cover visibility.
        const headings = destination.dom.querySelectorAll("h1");
        if (!fragment) assert.equal(headings.length, 1, `Unique destination heading for ${path}`);
        const target = fragment ? destination.dom.getElementById(fragment) : headings[0];
        assert.ok(target, `No destination content for ${row.href}`);
        if (row.family === "tithi") assert.equal(target.querySelector("th")?.text.trim().toLowerCase(), row.target);
        if (row.family === "festival") {
          assert.equal(target.text.trim(), row.heading);
          const dated = target.closest("article")?.querySelector("time");
          assert.equal(dated?.getAttribute("datetime") ?? dated?.getAttribute("dateTime"), row.date);
        }
        if (row.family === "nakshatra") {
          assert.ok(destination.dom.querySelector('meta[name="robots"]')?.getAttribute("content")?.includes("noindex"));
        }
        if (row.family === "tarot-card") {
          assert.equal(target.closest("details")?.querySelector("summary")?.text.trim(), heading);
          for (const passage of target.querySelectorAll("dd")) assert.ok(link.text.includes(passage.text.trim()));
        }
        receipt.status = "pass";
        receipt.heading = heading;
        receipt.answerText = link.text.trim();
        receipt.sourceLabelRendered = Boolean(sourceLabel);
        receipt.http = search.http;
        receipt.searchSHA256 = search.sha256;
        receipt.destinationSHA256 = destination.sha256;
        receipt.destinationHTTP = destination.http;
        receipt.canonical = canonical;
        receipt.targetText = target.text.trim().slice(0, 500);
      } catch (error) {
        receipt.status = "fail";
        receipt.reason = error.message;
      }
      results.push(receipt);
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  results.sort((a, b) => a.locale.localeCompare(b.locale) || a.query.localeCompare(b.query));
  const failures = results.filter(row => row.status !== "pass");
  const report = { checkedAt: new Date().toISOString(), environment: "loopback compiled preview",
    total: results.length, passed: results.length - failures.length,
    locales: new Set(rows.map(row => row.locale)).size, destinationPages: destinations.size,
    manifests: Object.fromEntries(["seo-reference-title-sources.json", "seo-adjudicated-festival-sources.json", "seo-puja-drekkana-sources.json"]
      .map(name => [name, digest(readFileSync(new URL(`../../docs/${name}`, import.meta.url)))])), rows: results };
  if (output) writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
  console.log("SOURCE_TITLE_SEARCH_HTTP=" + JSON.stringify({ ...report, rows: undefined,
    failures: failures.map(({ locale, query, reason }) => ({ locale, query, reason })) }));
  assert.equal(failures.length, 0, "Every source name must reach its exact rendered reference");
  return report;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await verifySourceTitleSearch(process.argv[2], process.argv[3]);
}
