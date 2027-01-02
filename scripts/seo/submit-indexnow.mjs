/**
 * Public search-discovery notification. Zero credentials, zero visitor/PII data.
 * Only verified, live, indexable public NAKSHARIX guide/shop URLs are submitted.
 * A 200/202 confirms receipt, not crawling, ranking, indexing or organic traffic.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

export const ORIGIN = "https://www.naksharix.com";
export const INDEXNOW_KEY = "ef1d79191967d8cf6d2404e50e8017c1";
export const INDEXNOW_KEY_URL = `${ORIGIN}/${INDEXNOW_KEY}.txt`;
const rashiRoutes = ["aries","taurus","gemini","cancer","leo","virgo","libra","scorpio","sagittarius","capricorn","aquarius","pisces"].map(sign=>"/zodiac/"+sign);
const growthRoutes = ["/free-kundli","/kundli-matching","/career-astrology","/marriage-astrology","/love-compatibility","/daily-horoscope","/weekly-horoscope","/monthly-horoscope"];
const ownerStockRoutes = [
  "/shop/nx-2-mukhi-rudraksha","/shop/nx-3-mukhi-rudraksha","/shop/nx-4-mukhi-rudraksha","/shop/nx-6-mukhi-rudraksha",
  "/shop/nx-8-mukhi-rudraksha","/shop/nx-9-mukhi-rudraksha","/shop/nx-10-mukhi-rudraksha","/shop/nx-11-mukhi-rudraksha",
  "/shop/nx-tulsi-mala","/shop/nx-sphatik-mala","/shop/nx-chandan-mala","/shop/nx-karungali-mala",
  "/shop/nx-kamal-gatta-mala","/shop/nx-vaijayanti-mala","/shop/nx-pyrite-bracelet","/shop/nx-rose-quartz-bracelet",
  "/shop/nx-tiger-eye-bracelet","/shop/nx-7-chakra-bracelet","/shop/nx-green-aventurine-bracelet","/shop/nx-lava-stone-bracelet",
  "/shop/nx-sodalite-bracelet","/shop/nx-hematite-bracelet","/shop/nx-clear-quartz-bracelet","/shop/nx-evil-eye-bracelet",
  "/shop/nx-ruby","/shop/nx-pearl","/shop/nx-emerald","/shop/nx-yellow-sapphire",
  "/shop/nx-blue-sapphire","/shop/nx-hessonite","/shop/nx-cats-eye","/shop/nx-opal",
  "/shop/nx-garnet","/shop/nx-raw-pyrite-stone","/shop/nx-amethyst-cluster","/shop/nx-rose-quartz-stones",
  "/shop/nx-clear-quartz-point","/shop/nx-citrine-cluster","/shop/nx-selenite-plate","/shop/nx-green-aventurine-crystal-tree",
  "/shop/nx-seven-chakra-stone-set","/shop/nx-navgraha-yantra","/shop/nx-kuber-yantra","/shop/nx-ganesh-yantra",
  "/shop/nx-saraswati-yantra","/shop/nx-surya-yantra","/shop/nx-shani-yantra","/shop/nx-vastu-yantra",
  "/shop/nx-baglamukhi-yantra","/shop/nx-durga-yantra","/shop/nx-hanuman-yantra","/shop/nx-brass-puja-thali",
  "/shop/nx-panchmukhi-diya","/shop/nx-copper-kalash","/shop/nx-puja-ghanti","/shop/nx-panchpatra-set",
  "/shop/nx-agarbatti-stand","/shop/nx-puja-chowki","/shop/nx-puja-aasan","/shop/nx-havan-kund",
  "/shop/nx-agarbatti-multipack","/shop/nx-dhoop-cones","/shop/nx-cotton-batti-multipack","/shop/nx-roli-kumkum-set",
  "/shop/nx-mauli-janeu-set","/shop/nx-chandan-paste","/shop/nx-dry-havan-samagri","/shop/nx-chunri-set",
  "/shop/nx-daily-puja-kit","/shop/nx-ganesh-puja-kit","/shop/nx-lakshmi-puja-kit","/shop/nx-satyanarayan-puja-kit",
  "/shop/nx-rudrabhishek-kit","/shop/nx-navgraha-puja-kit","/shop/nx-griha-pravesh-kit","/shop/nx-navratri-kit",
  "/shop/nx-hanuman-puja-kit","/shop/nx-saraswati-puja-kit","/shop/nx-mahashivratri-kit","/shop/nx-bhoomi-puja-kit",
  "/shop/nx-brass-ganesh-murti","/shop/nx-lakshmi-ganesh-set","/shop/nx-hanuman-murti","/shop/nx-krishna-murti",
  "/shop/nx-stone-shivling","/shop/nx-durga-murti","/shop/nx-brass-surya-wall-hanging","/shop/nx-copper-pyramid",
  "/shop/nx-decorative-toran","/shop/nx-evil-eye-hanging","/shop/nx-crystal-tortoise","/shop/nx-mini-wooden-mandir",
  "/shop/nx-bhagavad-gita","/shop/nx-hanuman-chalisa","/shop/nx-2027-printed-panchang","/shop/nx-vedic-astrology-beginner-book",
  "/shop/nx-numerology-workbook","/shop/nx-tarot-card-deck","/shop/nx-astrology-planner","/shop/nx-zodiac-pendant",
];
export const DISCOVERY_ROUTES = Object.freeze([
  "/",
  "/about",
  "/zodiac", ...rashiRoutes,
  "/partnerships",
  "/horoscope",
  "/hi",
  "/hi/about",
  "/faq",
  "/kumbh-mela-2027",
  "/hi/kumbh-mela-2027",
  "/festival-calendar",
  "/hi/festival-calendar",
  "/grahan-2027",
  "/yearly-horoscope",
  "/yearly-horoscope-2027",
  "/hi/yearly-horoscope-2027",
  "/hi/grahan-2027",
  "/puja-calendar",
  "/panchang",
  "/blog/daily-horoscope-personalization",
  "/blog/kundli-matching-score",
  "/blog/tarot-reflection",
  "/blog/lagna-vs-rashi",
  "/blog/kaal-sarp-dosha-rule",
  "/blog/panchang-five-elements",
  "/blog/lo-shu-grid-beginners",
  "/blog/vimshottari-dasha-timeline",
  "/blog/how-to-book-puja-online",
  "/blog/rudraksha-product-buying-checklist",
  "/blog/personalized-astrology-report-delivery-guide",
  "/blog",
  "/learn",
  "/shop", ...ownerStockRoutes,
  "/join-astrologer",
  "/shop/5-mukhi-rudraksha",
  "/shop/dhan-yog-bracelet",
  "/shop/shri-yantra",
  "/shop/rudraksha-mala",
  "/kundli",
  "/matchmaking",
  "/transits",
  ...growthRoutes,
  "/consultation",
  "/pricing",
  "/ai-astrologer",
  "/hi/free-kundli",
  "/hi/kundli-milan",
  "/tarot",
  "/numerology",
  "/weekly-love-horoscope",
  "/numerology-monthly-horoscope",
  "/reports",
  "/reports/wealth-report",
  "/reports/baby-name-report",
  "/reports/sade-sati-report",
  "/reports/manglik-kaal-sarp-report",
  "/reports/name-correction-report",
  "/reports/yearly-horoscope-report",
  "/reports/transit-report",
  "/reports/rahu-ketu-report",
  "/reports/jupiter-transit-report",
  "/reports/fortune-report",
  "/reports/premium-kundli",
  "/reports/couple-kundli",
  "/reports/love-report",
  "/reports/career-report",
  "/reports/numerology-lo-shu-report"
]);

export function assertDiscoveryConfiguration() {
  assert.match(INDEXNOW_KEY, /^[a-f0-9]{32}$/, "Invalid public IndexNow proof key");
  assert.equal(new Set(DISCOVERY_ROUTES).size, DISCOVERY_ROUTES.length, "Duplicate discovery routes");
  assert.ok(DISCOVERY_ROUTES.every(route => route === "/" || rashiRoutes.includes(route) || ["/zodiac","/partnerships","/horoscope","/join-astrologer"].includes(route) || /^\/(?:hi\/)?(?:kumbh-mela-2027|festival-calendar|grahan-2027|yearly-horoscope-2027)$/.test(route) || /^\/(?:yearly-horoscope|puja-calendar|panchang|about|faq|hi(?:\/about)?|blog(?:\/[a-z-]+)?|learn|shop(?:\/[a-z0-9-]+)?|reports(?:\/(?:premium-kundli|couple-kundli|career-report|wealth-report|love-report|baby-name-report|sade-sati-report|manglik-kaal-sarp-report|numerology-lo-shu-report|name-correction-report|yearly-horoscope-report|transit-report|rahu-ketu-report|jupiter-transit-report|fortune-report))?|kundli|matchmaking|transits|career-astrology|marriage-astrology|love-compatibility|daily-horoscope|weekly-horoscope|monthly-horoscope|pricing|ai-astrologer|consultation|free-kundli|hi\/(?:free-kundli|kundli-milan)|kundli-matching|tarot|numerology|weekly-love-horoscope|numerology-monthly-horoscope)$/.test(route)),
    "Unexpected or sensitive submission path");
  return DISCOVERY_ROUTES.map(route => ORIGIN + route);
}

async function readPublic(url, asText = true) {
  const response = await fetch(url, {
    redirect: "error",
    headers: { "accept": asText ? "text/plain,application/xml,text/html,application/json" : "application/json", "cache-control": "no-cache" },
    signal: AbortSignal.timeout(25000)
  });
  if (!response.ok) throw new Error("Public SEO endpoint unavailable: " + new URL(url).pathname + " HTTP " + response.status);
  return asText ? await response.text() : await response.json();
}

async function verifyExactProduction() {
  const expected = process.env.GITHUB_SHA;
  if (!/^[0-9a-f]{40}$/.test(expected ?? "")) throw new Error("RELEASE_SHA_NOT_PINNED");
  const attempts = 36;
  for (let n = 1; n <= attempts; n++) {
    try {
      const release = await readPublic(ORIGIN + "/api/release", false);
      if (release?.data?.commitSha === expected && release?.data?.branch === "complete-production-polish" &&
          release?.data?.environment === "production") {
        console.log("INDEXNOW_EXACT_RELEASE=PASS");
        return;
      }
    } catch (error) {
      console.log("INDEXNOW_RELEASE_PROBE=" + String(error?.message ?? error).slice(0,150));
    }
    if (n < attempts) await new Promise(resolve => setTimeout(resolve, 20000));
  }
  throw new Error("RELEASE_SHA_NOT_LIVE_NO_SUBMISSION");
}

// This source contains multiple independent page records. Compare only the
// allowlisted public records and never use a path supplied by page copy.
function growthChanges(before, after) {
  function records(source) {
    const sections = new Map();
    const start = source.indexOf("export const growthPages:");
    if (start < 0) return sections;
    const body = source.slice(start).split("\n};")[0];
    for (const m of body.matchAll(/^  "([a-z0-9-]+)": \{[\s\S]*?(?=^  "[a-z0-9-]+": \{|(?![\s\S]))/gm)) {
      sections.set("/"+m[1], m[0].trim());
    }
    if (sections.has("/kundli-matching")) sections.set("/kundli-matching", source.slice(0,start)+sections.get("/kundli-matching"));
    return sections;
  }
  const previous=records(before), current=records(after);
  if (growthRoutes.some(route=>!previous.has(route)||!current.has(route))) return growthRoutes;
  return growthRoutes.filter(route=>previous.get(route)!==current.get(route));
}

export function changedDiscoveryRoutes(all, changedFiles, growth = growthRoutes) {
  const selected = new Set();
  const add = route => { const url=ORIGIN+route; if(all.includes(url)) selected.add(url); };
  for (const file of changedFiles) {
    const direct=file.match(/^app\/(.*?)\/?page\.tsx$/);
    if(direct && !direct[1].includes("["))add(direct[1]?"/"+direct[1]:"/");
    if(file==="components/schema-markup.tsx" || file==="lib/seo-brand.ts" || file==="components/seo/brand-answers.tsx" || file==="components/legal-policy-page.tsx") ["/","/hi","/about","/hi/about","/faq"].forEach(add);
    if(file==="app/zodiac/[sign]/page.tsx" || file==="lib/rashi-reference.ts") ["/zodiac", ...rashiRoutes].forEach(add);
    if(file==="components/seo/rashi-exercise.tsx" || file==="lib/rashi-exercise.ts")add("/zodiac");
    if(file==="lib/reports/reading-guides.ts" || file==="components/report-reading-guide.tsx")all.filter(url=>url.startsWith(ORIGIN+"/reports/")).forEach(url=>selected.add(url));
    if(file==="lib/growth-pages.ts") growth.filter(route=>growthRoutes.includes(route)).forEach(add);
    if(file==="components/pricing-content.tsx") add("/pricing");
    if(file==="lib/shop/owner-catalogue.ts") ["/shop", ...ownerStockRoutes].forEach(add);
    if(file==="components/shop-coming-soon-content.tsx") add("/shop");
    if(file==="lib/i18n-safe-overrides.ts") add("/hi");
    if(file==="components/ai-astrologer-chat.tsx") add("/ai-astrologer");
    if(file==="components/home/approved-gallery-home.tsx")add("/");
    if(file==="components/seo/seasonal-guides.tsx" || file==="lib/seo-seasonal.ts" || file==="lib/seo-seasonal-copy.ts") ["/kumbh-mela-2027","/hi/kumbh-mela-2027","/festival-calendar","/hi/festival-calendar","/grahan-2027","/hi/grahan-2027"].forEach(add);
    if(file==="lib/horoscope/annual.ts" || file==="lib/horoscope/annual-rules.ts" || file==="components/horoscope/annual-guide-view.tsx") ["/yearly-horoscope","/yearly-horoscope-2027","/hi/yearly-horoscope-2027"].forEach(add);
    if(file==="lib/puja/observances.ts") ["/festival-calendar","/hi/festival-calendar","/puja-calendar"].forEach(add);
    if(file==="lib/blog-content.ts" || file.startsWith("app/blog/")) all.filter(url=>url.startsWith(ORIGIN+"/blog")).forEach(url=>selected.add(url));
    if(file==="lib/shop/organic-discovery.ts" || file==="components/shop/product-share-actions.tsx" || file==="app/shop/[slug]/page.tsx") all.filter(url=>url.startsWith(ORIGIN+"/shop")).forEach(url=>selected.add(url));
    if(file==="app/reports/[slug]/page.tsx" || file==="components/optional-report-next-step.tsx" || file==="components/relevant-report-discovery.tsx") all.filter(url=>url.startsWith(ORIGIN+"/reports")||/\/(free-kundli|kundli-matching|kundli-milan|tarot|numerology|weekly-love-horoscope|numerology-monthly-horoscope)$/.test(url)).forEach(url=>selected.add(url));
  }
  return [...selected];
}

function getChangedFiles() {
  const event=JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH || "", "utf8"));
  if (event.deleted || event.forced || !/^[0-9a-f]{40}$/.test(event.before || "") || !/^[0-9a-f]{40}$/.test(event.after || "") || event.before === "0".repeat(40) || event.after !== process.env.GITHUB_SHA) throw new Error("INDEXNOW_CHANGE_SCOPE_UNKNOWN");
  const files=execFileSync("git", ["diff","--name-only","--diff-filter=ACMR",event.before,event.after], {encoding:"utf8"}).trim().split("\n");
  const source="lib/growth-pages.ts";
  const growth=files.includes(source)
    ? growthChanges(execFileSync("git",["show",event.before+":"+source],{encoding:"utf8"}),readFileSync(source,"utf8"))
    : [];
  return {files,growth};
}

async function main() {
  const all = assertDiscoveryConfiguration();
  let urlList = all;
  if (process.argv.includes("--validate-only")) {
    assert.equal(changedDiscoveryRoutes(all,["lib/shop/owner-catalogue.ts"]).length,101);
    assert.deepEqual(changedDiscoveryRoutes(all,["app/join-astrologer/page.tsx"]),[ORIGIN+"/join-astrologer"]);
    assert.deepEqual(changedDiscoveryRoutes(all,["app/page.tsx"]),[ORIGIN+"/"]);
    assert.deepEqual(changedDiscoveryRoutes(all,["app/hi/about/page.tsx"]),[ORIGIN+"/hi/about"]);
    assert.deepEqual(changedDiscoveryRoutes(all,["app/admin/page.tsx","app/orders/page.tsx","README.md"]),[]);
    assert.equal(changedDiscoveryRoutes(all,["lib/seo-brand.ts"]).length,5);
    assert.deepEqual(changedDiscoveryRoutes(all,["app/hi/kumbh-mela-2027/page.tsx"]),[ORIGIN+"/hi/kumbh-mela-2027"]);
    assert.equal(changedDiscoveryRoutes(all,["lib/seo-seasonal.ts"]).length,6);
    assert.equal(changedDiscoveryRoutes(all,["lib/puja/observances.ts"]).length,3);
    assert.equal(changedDiscoveryRoutes(all,["lib/rashi-reference.ts"]).length,13);
    assert.deepEqual(changedDiscoveryRoutes(all,["app/zodiac/rashi-reference.csv/route.ts","app/ai-astrologer/chat/page.tsx"]),[]);
    assert.deepEqual(changedDiscoveryRoutes(all,["app/partnerships/page.tsx"]),[ORIGIN+"/partnerships"]);
    assert.equal(changedDiscoveryRoutes(all,["lib/reports/reading-guides.ts"]).length,15);
    assert.deepEqual(changedDiscoveryRoutes(all,["lib/rashi-exercise.ts"]),[ORIGIN+"/zodiac"]);
    assert.deepEqual(changedDiscoveryRoutes(all,["app/reports/private/page.tsx","app/shop/checkout/page.tsx","app/reports/premium-kundli/sample/page.tsx"]),[]);
    const source=readFileSync("lib/growth-pages.ts","utf8");
    assert.deepEqual(growthChanges(source,source),[]);
    for(const route of growthRoutes) {
      const changed=source.replace('path: "' + route + '"','path: "' + route + '", /* edit */');
      assert.deepEqual(changedDiscoveryRoutes(all,["lib/growth-pages.ts"],growthChanges(source,changed)),[ORIGIN+route]);
    }
    assert.deepEqual(changedDiscoveryRoutes(all,["components/pricing-content.tsx","components/shop-coming-soon-content.tsx","lib/i18n-safe-overrides.ts","components/ai-astrologer-chat.tsx"]),["/pricing","/shop","/hi","/ai-astrologer"].map(p=>ORIGIN+p));
    assert.deepEqual(changedDiscoveryRoutes(all,["app/puja-enquiry/page.tsx","app/ai-membership/page.tsx","app/pujas/page.tsx","app/checkout/page.tsx"]),[]);
    console.log("INDEXNOW_STATIC_CHECK=PASS;ROUTES=" + urlList.length + ";CHANGE_SCOPE=26/26_PASS");
    return;
  }
  if (process.env.GITHUB_REF !== "refs/heads/complete-production-polish")
    throw new Error("NOT_AUTHORIZED_PRODUCTION_BRANCH");
  if(process.env.GITHUB_EVENT_NAME !== "workflow_dispatch"){
    const {files,growth}=getChangedFiles();
    urlList=changedDiscoveryRoutes(all, files, growth);
  }
  if (!urlList.length) { console.log("INDEXNOW_SKIPPED_NO_CHANGED_PUBLIC_ROUTES"); return; }
  await verifyExactProduction();

  const keyFile = (await readPublic(INDEXNOW_KEY_URL)).trim();
  assert.equal(keyFile, INDEXNOW_KEY, "INDEXNOW_PUBLIC_KEY_VERIFICATION_FAILED");
  console.log("INDEXNOW_HOST_PROOF=PASS");

  const sitemap = await readPublic(ORIGIN + "/sitemap.xml");
  for (const url of urlList) {
    if (!sitemap.includes("<loc>" + url + "</loc>"))
      throw new Error("PUBLIC_SITEMAP_MISSING_URL=" + new URL(url).pathname);
  }
  console.log("INDEXNOW_SITEMAP_CHECK=PASS;URLS=" + urlList.length);

  for (const url of urlList) {
    const html = await readPublic(url);
    // Next.js metadata may be streamed after </head>. Check real markup, not
    // serialized script payloads or comments that can contain unrelated text.
    const head = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "").replace(/<!--[\s\S]*?-->/g, "");
    if (/<meta[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(head) ||
        /<meta[^>]*content=["'][^"']*noindex[^"']*["'][^>]*name=["']robots["']/i.test(head))
      throw new Error("NON_INDEXABLE_URL=" + new URL(url).pathname);
  }
  console.log("INDEXNOW_LIVE_PAGES=PASS");

  const response = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    redirect: "error",
    headers: { "content-type": "application/json; charset=utf-8", "accept": "text/plain" },
    body: JSON.stringify({ host: "www.naksharix.com", key: INDEXNOW_KEY, keyLocation: INDEXNOW_KEY_URL, urlList }),
    signal: AbortSignal.timeout(30000)
  });
  if (![200, 202].includes(response.status)) {
    throw new Error("INDEXNOW_NOT_ACCEPTED_HTTP_" + response.status);
  }
  console.log("INDEXNOW_SUBMISSION_ACCEPTED=YES;HTTP=" + response.status +
    ";URL_COUNT=" + urlList.length + ";GOOGLE_INDEXED=UNKNOWN;SEARCH_TRAFFIC_GAIN=NOT_MEASURED");
}

main().catch(error => {
  console.error("INDEXNOW_FAIL_CLOSED=" + String(error?.message ?? error));
  process.exitCode = 1;
});
