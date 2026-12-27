import assert from "node:assert/strict";

export const BASE_URL = "https://www.naksharix.com";
const ADS_SELLER = "google.com, pub-7848529669366564, DIRECT, f08c47fec0942fa0";


// Check actual server-rendered HTML, not strings embedded in Next.js hydration scripts.
// Three owner-controlled modes: paused, unpaid request-only, verified paid launch.
// Request-only is deliberately noindex. Unexplained noindex on paid launch fails.
export function classifyPujaPage(html) {
  const rendered = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  const robots = (rendered.match(/<meta\b[^>]*>/gi) ?? [])
    .filter(tag => /\bname=["']robots["']/i.test(tag));
  const noindex = robots.some(tag => /\bcontent=["'][^"']*\bnoindex\b/i.test(tag));
  const paused = rendered.match(/<section\b[^>]*\baria-labelledby=["']puja-coming-soon-heading["'][^>]*>[\s\S]*?<\/section>/i)?.[0] ?? "";
  const active = /\bid=["']puja-catalogue-heading["']/i.test(rendered);
  // The page content uses a div beneath the layout's sole main landmark.
  // Retain legacy main markup support without changing the release-state rules.
  const modes=[...rendered.matchAll(/<(?:main|div)\b[^>]*\bdata-puja-mode=["']([^"']+)["']/gi)].map(x=>x[1]);
  if(modes.length>1||modes.some(mode=>!["paused","request-only","active"].includes(mode)))return "invalid";
  const mode=modes[0];
  if (paused && !active && noindex && (!mode||mode==="paused") &&
      paused.includes("Coming Soon") &&
      paused.includes("नई पूजा बुकिंग और ऑनलाइन भुगतान उपलब्ध नहीं हैं।") &&
      !/(?:Book Now|Request preferred date|href=["']\/puja-booking(?:[?"'/]|$))/i.test(paused)) {
    return "paused";
  }
  const requestFirst=!paused && active &&
      rendered.includes("Puja Directory") &&
      rendered.includes("No upfront payment") &&
      rendered.includes("Request preferred date") &&
      /href=["']\/puja-booking\?item=[^"']+/i.test(rendered) &&
      !/>\s*(?:Book Now|Pay Now|Pay upfront)\s*</i.test(rendered);
  if(requestFirst&&mode==="request-only"&&noindex&&rendered.includes("request date without paying")){
    return "request-only";
  }
  if(requestFirst&&(!mode||mode==="active")&&!noindex){
    return "active";
  }
  return "invalid";
}

// Storefront markup can arrive after a large Next.js data stream. Check the
// rendered controls, independently of the visitor's display language.
function catalogueMarkup(html) {
  return html.replace(/<!--[\s\S]*?-->|<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
}

function shopReady(html) {
  const rendered = catalogueMarkup(html);
  if (!/<header\b[^>]*\bdata-testid=["']shop-context-header["'][^>]*>[\s\S]*?<h1\b[^>]*>\s*[^<\s]/i.test(rendered)) return false;
  const grid = rendered.search(/<div\b[^>]*\bdata-testid=["']compact-shop-grid["']/i);
  if (grid < 0) return false;
  const cards = rendered.slice(grid).matchAll(/<article\b[^>]*\bdata-product-id=["'][^"']+["'][^>]*>([\s\S]*?)<\/article>/gi);
  for (const [, card] of cards) {
    if (!/<a\b[^>]*\bhref=["']\/shop\/[^"']+["']/i.test(card)) continue;
    for (const [, attrs, contents] of card.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)) {
      if (/\s(?:hidden|disabled)(?:\s|=|$)|\saria-(?:disabled|hidden)=["']true["']/i.test(attrs)) continue;
      if (/\saria-label=["'][^"'\s][^"']*["']/i.test(attrs) &&
          /<svg\b[^>]*\blucide-shopping-cart\b/i.test(contents) &&
          contents.replace(/<[^>]+>/g, "").trim()) return true;
    }
  }
  return false;
}

function reportsReady(html) {
  const rendered = catalogueMarkup(html);
  const start = rendered.search(/<div\b[^>]*\bid=["']report-catalogue["']/i);
  if (start < 0 || !/<h1\b[^>]*>\s*[^<\s]/i.test(rendered)) return false;
  const catalogue = rendered.slice(start);
  const slugs = new Set(Array.from(catalogue.matchAll(/<a\b[^>]*\bhref=["']\/reports\/([a-z0-9-]+)["']/gi), m => m[1]));
  return slugs.size >= 15 && /(?:INR|₹)\s*[1-9][0-9,]*/.test(catalogue);
}

export async function checkPublicEndpoints(fetcher = fetch, base = BASE_URL) {
  const endpoints = [
    "/api/health", "/api/release", "/api/ops/readiness", "/ads.txt",
    "/", "/kundli", "/shop", "/pujas", "/puja-calendar",
    "/reports", "/consultation", "/advertising", "/robots.txt", "/sitemap.xml"
  ];
  const results = [];
  let pujaState = "invalid";
  for (const path of endpoints) {
    let passed = false;
    let status = "unreachable";
    try {
      const response = await fetcher(base + path, {
        cache: "no-store", redirect: "follow", signal: AbortSignal.timeout(18000)
      });
      status = String(response.status);
      if (response.ok) {
        const body = await response.text();
        if (path === "/api/health") {
          const data = JSON.parse(body).data;
          passed = data?.status === "ok" &&
            data?.checks?.app === "ok" && data?.checks?.database === "ok";
        } else if (path === "/api/release") {
          const data = JSON.parse(body).data;
          passed = data?.environment === "production" &&
            data?.branch === "complete-production-polish" &&
            /^[a-f0-9]{40}$/.test(data?.commitSha ?? "");
        } else if (path === "/api/ops/readiness") {
          const data = JSON.parse(body).data;
          passed = data?.environment === "production" &&
            data?.services?.databaseSchema?.ready === true &&
            data?.services?.email?.enabled === true &&
            data?.services?.reportStorage?.enabled === true;
        } else if (path === "/ads.txt") {
          passed = body.trim() === ADS_SELLER;
        } else if (path === "/robots.txt") {
          passed = body.includes("Sitemap: https://www.naksharix.com/sitemap.xml") &&
            body.includes("Disallow: /admin") && body.includes("Disallow: /api");
        } else if (path === "/sitemap.xml") {
          passed = body.includes("https://www.naksharix.com/reports") &&
            body.includes("https://www.naksharix.com/shop") &&
            !body.includes("<loc>https://www.naksharix.com/admin");
          const pujaRoot = /<loc>\s*https:\/\/www\.naksharix\.com\/pujas\/?\s*<\/loc>/i.test(body);
          const pujaEntry = /<loc>\s*https:\/\/www\.naksharix\.com\/pujas(?:\/[^<]*)?\s*<\/loc>/i.test(body);
          passed = passed && (pujaState === "paused" || pujaState === "request-only" ? !pujaEntry :
            pujaState === "active" ? pujaRoot : false);
        } else if (path === "/reports") {
          passed = reportsReady(body);
        } else if (path === "/pujas") {
          pujaState = classifyPujaPage(body);
          passed = pujaState !== "invalid";
        } else if (path === "/shop") {
          passed = shopReady(body);
        } else {
          passed = body.length > 300 && !/Authentication Required/i.test(body);
        }
      }
    } catch {
      // Never log response bodies, headers, cookies, birth data or credentials.
    }
    results.push({path, passed, status});
  }
  return {passed: results.every(item => item.passed), results, pujaState};
}

if (process.argv[1]?.endsWith("check-public-endpoints.mjs")) {
  let result;
  for (let attempt = 1; attempt <= 3; attempt++) {
    result = await checkPublicEndpoints();
    if (result.passed) break;
    if (attempt < 3) await new Promise(resolve => setTimeout(resolve, 10000));
  }
  assert.ok(result);
  console.log("NAKSHARIX_PUBLIC_MONITOR=" + (result.passed ? "PASS" : "FAIL"));
  console.log("PUBLIC_ENDPOINT_COUNT=" + result.results.length);
  console.log("PUJA_PUBLIC_STATE=" + result.pujaState);
  if (!result.passed) {
    console.error("FAILED_PATHS=" + result.results.filter(x => !x.passed)
      .map(x => x.path + " HTTP_" + x.status).join(", "));
    process.exitCode = 1;
  }
}
