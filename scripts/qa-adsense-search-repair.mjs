import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=(x)=>readFileSync(x,"utf8");
const s=read("app/sitemap.ts"),a=read("app/astrology/[slug]/page.tsx");
const n=read("app/nakshatra/[slug]/page.tsx"),p=read("app/pujas/[id]/page.tsx");
const r=read("app/robots.ts"),hi=read("app/hi/page.tsx");
const years=read("app/yearly-horoscope-2026/page.tsx");
const guides=read("lib/puja/curated-guides.ts");
assert.ok(!hi.includes("/hi/daily-horoscope")&&hi.includes("/hi/aaj-ka-rashifal"),"Hindi homepage must link to the real Hindi horoscope route");
assert.ok(read("app/hi/daily-horoscope/page.tsx").includes('permanentRedirect("/hi/aaj-ka-rashifal")'),"Retired Hindi URL must redirect, not return 404");
assert.ok(read("scripts/ops/check-sitemap-canonicals.mjs").includes("SITEMAP_NOINDEX")&&read("scripts/ops/check-sitemap-canonicals.mjs").includes("CANONICAL_MISMATCH"),"Sitemap scanner must detect indexability regressions");
assert.ok(years.includes('permanentRedirect("/yearly-horoscope")')&&s.includes('page.path !== "/yearly-horoscope-2026"'),"Duplicate yearly URLs must consolidate with a permanent redirect and disappear from the sitemap");
const redirects=read("next.config.mjs");
for(const [source,dest] of [
  ["/hi/daily-horoscope","/hi/aaj-ka-rashifal"],
  ["/yearly-horoscope-2026","/yearly-horoscope"],
  ["/astrology/astrology","/astrology"],
  ["/astrology/horoscope","/horoscope"],
  ["/astrology/kundli","/kundli"],
  ["/astrology/numerology","/numerology"],
  ["/astrology/tarot-reading","/tarot"],
  ["/astrology/panchang","/panchang"]
]) assert.ok(redirects.includes('source: "'+source+'", destination: "'+dest+'", permanent: true'),"Legacy SEO alias must use real server HTTP 308, not streamed meta refresh: "+source);

assert.ok(a.includes("permanentRedirect(page.path)")&&!s.includes('seoLandingPages.map('),"Thin SEO doorway routes must redirect to their functional canonical pages");
assert.ok(n.includes("robots: { index: false, follow: true }")&&!s.includes("nakshatras.map("),"Unreviewed generic Nakshatra detail stubs must not be claimed as original indexable articles");
assert.ok(p.includes("!release.requestOnly && !findKumbhEvent(id) && isCuratedPujaGuide(id)")&&p.includes("curatedGuide.sections.map(")&&
  s.includes("puja.enabled ?")&&s.includes("Object.keys(puja.offers).filter(id=>!findKumbhEvent(id)).filter(id=>isCuratedPujaGuide(id))"),"Only individually authored Puja guides should be in sitemap");
for(const id of ["rudrabhishek","maha-lakshmi-puja","saraswati-puja","satyanarayan-katha","hanuman-puja","ganesh-puja","navagraha-shanti-puja","griha-pravesh-puja","diwali-lakshmi-puja","durga-saptashati-path"])assert.ok(guides.includes('"'+id+'"'),"Missing independently authored guide "+id);
assert.ok(r.includes('"/astrologer/"')&&r.includes('"/astrologer$"'),"Private astrologer robots rule must not accidentally mask public /astrologers");
const canonicalAstrologyIndex=read("app/astrology/page.tsx");
assert.ok(canonicalAstrologyIndex.includes("href={path}") && canonicalAstrologyIndex.includes("page.path") &&
  !canonicalAstrologyIndex.includes("href={`/astrology/${slug}`}"),
  "Astrology hub navigation and JSON-LD must link to actual canonical pages, not retired redirect aliases");
console.log("NAKSHARIX_ADSENSE_CONTENT_AND_CANONICAL_QA=PASS;BROKEN_HINDI_LINK=FIXED;DUPLICATE_ALIASES=308;ORIGINAL_GUIDES=10;PUBLIC_TOOLS_PRESERVED=YES");
