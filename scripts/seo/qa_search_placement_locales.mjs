/** Run against a disposable local DB seeded with the verified search migrations. */
import assert from "node:assert/strict";
import * as globalLanguages from "../../lib/global-languages.mjs";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";
import { sourceLoader } from "../qa-browser-module-loader.mjs";

assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(process.env.DATABASE_URL).hostname));
const db = new PrismaClient();
const require = createRequire(import.meta.url);
globalThis.React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { parse } = require("next/dist/compiled/node-html-parser/index.js");
const pages = ["/astrology", "/hi/about"];
let language = "en";
const load = sourceLoader({
  "server-only": {}, "@/lib/db": { prisma: db }, "@/lib/seo": { seo: () => ({}) },
  "@/lib/global-languages.mjs": { ...globalLanguages, resolveRegionalLanguage: () => ({ active: language, suggested: language }) },
  "@/app/sitemap": async () => pages.map(path => ({ url: "https://www.naksharix.com" + path })),
  "@/lib/shop/catalogue-store": { getShopCatalogue: async () => ({ products: [], storageReady: true }) },
  "@/lib/search/preview-answers": { translatedSearchPreview: async () => null },
  "next/headers": { headers: async () => new Headers(), cookies: async () => ({ get: () => undefined }) },
  "next/link": ({ children, href, ...props }) => React.createElement("a", { href, ...props }, children)
});

try {
  const { verifiedSearchDocuments, publishedSearchEntries } = load("lib/search/verified-placements.ts");
  const SearchPage = load("app/search/page.tsx").default;
  const retained = await db.$queryRaw`SELECT p."term", p."locale", p."path", d."locale" AS "textLanguage"
    FROM "PublicSearchPlacement" p JOIN "PublicSearchSource" s ON s."path" = p."path"
    JOIN "PublicSearchDocument" d ON d."path" = p."path" AND d."runId" = s."runId"
    WHERE d."locale" = CASE p."locale" WHEN 'hinglish' THEN 'hi-Latn' ELSE p."locale" END
      AND p."locale" IN ('en','hi','hinglish') ORDER BY p."path"`;
  const byTerm = new Map();
  for (const row of retained) {
    if (!byTerm.has(row.term)) byTerm.set(row.term, []);
    byTerm.get(row.term).push(row);
  }
  assert.ok(byTerm.size);
  let lookups = 0, rendered = 0;
  for (language of ["en", "hi", "hinglish"]) {
    for (const [term, rows] of byTerm) {
      const preferred = rows.filter(row => row.locale === language);
      const expected = (preferred.length ? preferred : rows).map(row => [row.path, row.textLanguage]);
      const results = await verifiedSearchDocuments(term, language);
      assert.deepEqual(results.map(row => [row.path, row.textLanguage]), expected, language + " " + term);
      lookups++;
    }
    for (const path of pages) {
      const evidence = retained.find(row => row.path === path && (path !== "/hi/about" || row.term === "naksharix क्या है वैदिक ज्योतिष जन्म कुंडली और डिजिटल रिपोर्ट"));
      assert.ok(evidence, "Missing indexed page " + path);
      const placements = await verifiedSearchDocuments(evidence.term, language);
      assert.deepEqual(await publishedSearchEntries([], placements, async () => new Set()), []);
      const html = parse(renderToStaticMarkup(await SearchPage({ searchParams: Promise.resolve({ q: evidence.term }) })));
      const link = html.querySelector('[data-search-results] a[href="' + path + '"]');
      assert.equal(link?.getAttribute("hreflang"), evidence.textLanguage);
      assert.equal(link.querySelector("h3")?.getAttribute("lang"), evidence.textLanguage);
      assert.equal(link.querySelector("h3")?.text, placements.find(row => row.path === path).title);
      assert.equal(link.querySelectorAll('[lang="' + evidence.textLanguage + '"]').length, 2);
      rendered++;
    }
  }
  // Isolated, synthetic metadata exercises the SQL ranker, publication gate and
  // actual translation mapping. Roll the fixture back, including on success.
  const rollback = new Error("Discard document retrieval fixture");
  let documentChecks = 0;
  await assert.rejects(db.$transaction(async tx => {
    const { searchPublishedDocuments } = sourceLoader({
      "server-only": {}, "@/lib/db": { prisma: tx },
    })("lib/search/verified-placements.ts");
    const english = "/kundli-matching", hindi = "/hi/kundli-milan";
    const withheld = "/qa-private-compass", stale = "/qa-stale-compass", product = "/shop/qa-compass";
    const publicPaths = new Set([english, hindi, stale, product]);
    for (const path of [english, hindi, withheld, stale, product]) {
      const source = { runId: "qa-compass", pageHash: "qa", checkedAt: new Date(0) };
      await tx.publicSearchSource.upsert({ where: { path }, create: { path, ...source }, update: source });
      const document = {
        runId: path === stale ? "qa-previous" : source.runId,
        locale: path === hindi ? "hi" : "en",
        title: path === hindi ? "दिशा मापक" : "Amber compass calibration manual",
        summary: path === hindi ? "दिशाओं की संदर्भ पुस्तिका।" : "Read the calibration procedure for amber compasses.",
        domHash: "qa",
      };
      await tx.publicSearchDocument.upsert({ where: { path }, create: { path, ...document }, update: document });
    }
    const catalogue = [{ href: english, category: "tool", calculator: { names: ["amber compass"] } }];
    const find = async (query, paths = publicPaths) =>
      (await searchPublishedDocuments(query, "en", catalogue, async () => paths)).map(entry => entry.href);
    for (const [query, expected] of [
      ["amber compass calibration", [english]],
      ["amber compass in Hindi", [hindi]],
      ["amber compass in English", [english]],
      ["open amber compass in Hindi", [hindi]],
      ["open free amber compass in Hindi", []],
      ["open amber telescope in Hindi", []],
      ["amber compass in Hindi in English", []],
      ["amber compass 2079", []],
      ["amber compass offbrandwidget", []],
      ["amber compass without calibration", []],
      ["amber compass only with foil", []],
      ["the to of", []],
      ["calibration", []],
    ]) {
      assert.deepEqual(await find(query), expected);
      documentChecks++;
    }
    assert.deepEqual(await find("amber compass in Hindi", new Set([english])), []);
    assert.deepEqual(await searchPublishedDocuments("amber compass", "en", [], async () => { throw Error("Unavailable"); }), []);
    const offline = sourceLoader({ "server-only": {}, "@/lib/db": { prisma: {
      $queryRaw: async () => { throw Error("Unavailable"); },
    } } })("lib/search/verified-placements.ts");
    assert.deepEqual(await offline.searchPublishedDocuments("amber compass", "en", [], async () => publicPaths), []);
    documentChecks += 3;
    throw rollback;
  }), error => error === rollback);
  console.log(JSON.stringify({ verifiedPlacements: retained.length, distinctTerms: byTerm.size, lookups, rendered, documentChecks }));
} finally {
  await db.$disconnect();
}
