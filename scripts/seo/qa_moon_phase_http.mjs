/** Check rendered site search cards against their actual bilingual guide fragments. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import htmlParser from "next/dist/compiled/node-html-parser/index.js";

export async function verifyMoonPhaseSearch(base, preview = false) {
  const origin = new URL(base);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname));
  const source = readFileSync(new URL("../../lib/search/moon-phase-labels.ts", import.meta.url), "utf8");
  const table = Object.fromEntries(source.split("\n").filter(line => line.startsWith('  "')).map(line => {
    return Object.entries(JSON.parse("{" + line.trim().replace(/,$/u, "") + "}"))[0];
  }));
  const headings = {
    en: { new: "New moon and Amavasya", full: "Full moon and Purnima" },
    hi: { new: "नया चाँद और अमावस्या", full: "पूरा चाँद और पूर्णिमा" },
  };
  async function get(path, locale) {
    const response = await fetch(new URL(path, origin), {
      headers: { Cookie: "naksharix-language=" + locale, "Accept-Language": locale, "User-Agent": "Googlebot" },
      redirect: "error",
    });
    assert.equal(response.status, 200, path);
    return htmlParser.parse(await response.text());
  }
  const pages = {
    en: await get("/festival-calendar", "en"),
    hi: await get("/hi/festival-calendar", "hi"),
  };
  let passed = 0;
  for (const [locale, names] of Object.entries(table)) {
    if (!preview && locale !== "en" && locale !== "hi") continue;
    const language = locale === "hi" ? "hi" : "en";
    for (const [phase, label] of Object.entries(names)) {
      const search = await get("/search?q=" + encodeURIComponent(label), locale);
      const link = search.querySelector('[data-search-results] a');
      assert.ok(link, locale + " / " + phase);
      const target = new URL(link.getAttribute("href"), origin);
      assert.equal(target.pathname, language === "hi" ? "/hi/festival-calendar" : "/festival-calendar");
      const anchor = pages[language].getElementById(decodeURIComponent(target.hash.slice(1)));
      assert.equal(anchor?.text.trim(), headings[language][phase]);
      assert.equal(link.getAttribute("lang"), language);
      passed++;
    }
  }
  for (const [locale, phrase] of [["tcy", "unrecognized lunar example"], ["en", "full moon hotel"],
    ...(!preview ? [["fr", table.fr.full]] : [])]) {
    const result = await get("/search?q=" + encodeURIComponent(phrase), locale);
    assert.ok(result.querySelectorAll("[data-search-results] a").every(link => {
      const heading = link.querySelector("h3")?.text.trim() || "";
      return !Object.values(headings).some(names => Object.values(names).includes(heading));
    }));
  }
  console.log("MOON_PHASE_SEARCH_HTTP=" + JSON.stringify({ preview, checkedLabels: passed }));
}
