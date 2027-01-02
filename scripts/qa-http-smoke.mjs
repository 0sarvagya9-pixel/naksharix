import { readFileSync } from "node:fs";
const baseUrl = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000";
const failures = [];
const passes = [];

function pass(name, detail = "") {
  passes.push({ name, detail });
}

function fail(name, detail) {
  failures.push({ name, detail });
}

async function request(path, init = {}) {
  return fetch(new URL(path, baseUrl), { redirect: "manual", ...init });
}

async function expectStatus(path, expected, init, name = path) {
  try {
    const response = await request(path, init);
    if (response.status !== expected) {
      fail(name, `expected ${expected}, received ${response.status}`);
      return null;
    }
    pass(name, `HTTP ${response.status}`);
    return response;
  } catch (error) {
    fail(name, error instanceof Error ? error.message : String(error));
    return null;
  }
}

const publicPages = [
  ["/", "Vedic Astrology Tools"],
  ["/about", "About Naksharix"],
  ["/consultation", "Astrology Consultations"],
  ["/pricing", "Services and Pricing"],
  ["/shop", "Naksharix Spiritual Catalogue"],
  ["/ai-astrologer", "AI Astrologer"]
];

for (const [path, titleMarker] of publicPages) {
  const response = await expectStatus(path, 200, undefined, `public page ${path}`);
  if (!response) continue;
  const html = await response.text();
  if (!html.includes(titleMarker)) fail(`title marker ${path}`, `missing ${titleMarker}`);
  else pass(`title marker ${path}`, titleMarker);
  for (const forbidden of ["1M+", "10k+", "98%", "Trusted by Millions", "AI-Powered Accuracy", "Gemini-powered", "placeholder payments"]) {
    if (html.toLowerCase().includes(forbidden.toLowerCase())) fail(`claim safety ${path}`, `found ${forbidden}`);
  }
  if (path === "/pricing" && /subscribe to|INR 499\/mo|INR 1499\/mo/i.test(html)) {
    fail("pricing safety", "unsupported public subscription checkout is visible");
  }
  if (path === "/shop" && /buy now|pay with razorpay|complete payment/i.test(html)) {
    fail("shop safety", "unsupported ecommerce control is visible");
  }
}

const redirects = [
  ["/talk-to-kundli", "/ai-astrologer"],
  ["/chatbot", "/ai-astrologer"],
  ["/terms", "/terms-and-conditions"],
  ["/privacy", "/privacy-policy"],
  ["/match-making", "/matchmaking"],
  ["/auth/login", "/login"],
  ["/auth/signup", "/signup"]
];

for (const [path, destination] of redirects) {
  const response = await request(path);
  if (![307, 308].includes(response.status)) {
    fail(`redirect ${path}`, `expected 307/308, received ${response.status}`);
    continue;
  }
  const location = response.headers.get("location") ?? "";
  if (!location.endsWith(destination)) fail(`redirect ${path}`, `expected ${destination}, received ${location}`);
  else pass(`redirect ${path}`, destination);
}

const robotsResponse = await expectStatus("/robots.txt", 200, undefined, "robots.txt");
if (robotsResponse) {
  const robots = await robotsResponse.text();
  for (const route of ["/api", "/admin", "/dashboard", "/ai-astrologer", "/talk-to-kundli", "/chatbot"]) {
    if (!robots.includes(`Disallow: ${route}`)) fail("robots coverage", `missing ${route}`);
  }
  for (const route of ["/consultation", "/shop"]) {
    if (!robots.includes(`Allow: ${route}`)) fail("robots coverage", `${route} is not allowed`);
  }
}

const sitemapResponse = await expectStatus("/sitemap.xml", 200, undefined, "sitemap.xml");
if (sitemapResponse) {
  const sitemap = await sitemapResponse.text();
  for (const active of ["/consultation", "/shop"]) {
    if (!sitemap.includes(active)) fail("sitemap active routes", `${active} missing`);
  }
  for (const unavailable of ["/ai-astrologer", "/talk-to-kundli", "/chatbot"]) {
    if (sitemap.includes(unavailable)) fail("sitemap unavailable routes", `found ${unavailable}`);
  }
}

const healthResponse = await expectStatus("/api/health", 200, undefined, "health endpoint");
if (healthResponse) {
  const body = await healthResponse.json();
  if (body.data?.status !== "ok" || body.data?.checks?.database !== "ok") {
    fail("health payload", JSON.stringify(body));
  } else {
    pass("health payload", "database ok");
  }
}

const opsResponse = await expectStatus("/api/ops/readiness", 200, undefined, "public capability readiness");
if (opsResponse) {
  const responseBody = await opsResponse.json();
  const schema = responseBody.data?.services?.databaseSchema;
  if (schema?.ready !== true || schema?.missingCount !== 0) {
    fail("predeploy feature schema", "Disposable database is missing LearningProgress or PujaPartner");
    // Debug metadata ONLY against disposable CI localhost PostgreSQL. Read-only,
    // no credentials and no application rows are printed; never connect to Neon.
    const db = process.env.DATABASE_URL;
    if (process.env.CI === "true" && db) {
      try {
        const uri = new URL(db);
        if (["localhost", "127.0.0.1"].includes(uri.hostname) &&
            ["/naksharix", "/naksharix_browser"].includes(uri.pathname)) {
          const { PrismaClient } = await import("@prisma/client");
          const client = new PrismaClient();
          try {
            const metadata = await client.$transaction(async (tx) => {
              await tx.$executeRaw`SET TRANSACTION READ ONLY`;
              const columns = await tx.$queryRaw`SELECT table_name, column_name, data_type, udt_name, is_nullable, datetime_precision FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('LearningProgress','PujaPartner') ORDER BY table_name,column_name`;
              const indexes = await tx.$queryRaw`SELECT tablename, indexname, indexdef FROM pg_indexes WHERE schemaname='public' AND tablename IN ('LearningProgress','PujaPartner') ORDER BY tablename,indexname`;
              const constraints = await tx.$queryRaw`SELECT c.conrelid::regclass::text AS table_name,c.conname,c.contype,c.convalidated,c.confdeltype,c.confupdtype,pg_get_constraintdef(c.oid) AS definition FROM pg_constraint c WHERE c.conrelid IN (to_regclass('public."LearningProgress"'),to_regclass('public."PujaPartner"')) ORDER BY c.conname`;
              return {columns,indexes,constraints};
            });
            console.log("DISPOSABLE_SCHEMA_METADATA=" + JSON.stringify(metadata));
          } finally { await client.$disconnect(); }
        }
      } catch (diagnosticError) {
        console.log("DISPOSABLE_SCHEMA_METADATA_UNAVAILABLE=" + String(diagnosticError).slice(0,160));
      }
    }

  } else pass("predeploy feature schema", "both staged feature tables and indexes exist");
}
const calendarPage = await expectStatus("/puja-calendar", 200, undefined, "rolling Hindu Puja calendar page");
if (calendarPage) {
  const html = await calendarPage.text();
  if (!html.includes("Upcoming Puja Calendar")) fail("Hindu Puja calendar title", "Expected calendar page content");
  else pass("Hindu Puja calendar title", "source-reviewed calendar render");
}
const calendarFeed = await expectStatus("/api/puja/calendar", 200, undefined, "rolling Puja API");
if (calendarFeed) {
  const payload = await calendarFeed.json();
  const calendar = payload?.data;
  const valid = calendar && /^\d{4}-\d{2}-\d{2}$/.test(calendar.from) &&
    /^\d{4}-\d{2}-\d{2}$/.test(calendar.untilExclusive) &&
    calendar.bookingAvailable === false &&
    calendar.exhaustiveRegionalCoverage === false &&
    Array.isArray(calendar.events) &&
    calendar.events.length > 0 &&
    calendar.events.every((item) => item.date >= calendar.from &&
      item.date < calendar.untilExclusive && item.bookingStatus === "information_only");
  if (!valid) fail("Puja calendar feed truth", "Invalid range or unverified booking claim");
  else pass("Puja calendar feed truth", calendar.events.length + " informational events");
}
for (const kind of ["SHOP", "PUJA"]) {
  const response = await expectStatus("/commerce-enquiry?kind=" + kind, 200, undefined, "commerce enquiry page " + kind);
  if (response) {
    const html = await response.text();
    const isLiveShop = kind === "SHOP";
    // Next.js streamed server redirects can return HTTP 200 with a
    // NEXT_REDIRECT RSC instruction instead of the final HTML document.
    const pujaRedirected = html.includes("NEXT_REDIRECT;replace;/pujas;307;") ||
      html.includes("NEXT_REDIRECT;push;/pujas;307;");
    const valid = isLiveShop
      ? html.includes("Product availability enquiry") && html.includes("Sign in")
      : ((html.includes("Coming Soon") || html.includes("जल्द आ रही हैं")) ||
          pujaRedirected) && !html.includes("Book Now");
    if (!valid) fail("commerce enquiry page " + kind, "incorrect active/pause status");
    else pass("commerce enquiry page " + kind, isLiveShop ? "source-owned shop login fence" : "Puja Coming Soon, no enquiry form");
  }
}
await expectStatus("/api/commerce/enquiries", 403, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ kind: "SHOP", itemId: "5-mukhi-rudraksha", quantity: 1, message: "Please confirm stock and shipping." })
}, "commerce enquiry rejects POST without CSRF");
const pujaDirectory = await expectStatus("/pujas", 200, undefined, "traditional Puja directory");
if (pujaDirectory) {
  const html = await pujaDirectory.text();
  if (!(html.includes("Coming Soon") || html.includes("जल्द आ रही हैं")) || html.includes("Book Now"))
    fail("Puja directory", "Coming Soon missing or checkout CTA still visible");
  else pass("Puja directory", "single Coming Soon page without booking buttons");
}
for (const [url,label] of [
  ["/pujas/rudrabhishek","Puja detail"],
  ["/pujas/navagraha-shanti-puja","Navagraha detail"],
  ["/shop/5-mukhi-rudraksha","Shop product detail"],
  ["/shop/shri-yantra","Shop Yantra detail"]
]) await expectStatus(url,200,undefined,label);
// Next.js may stream a notFound() page with HTTP 200 after headers have begun.
const unknownPuja = await request("/pujas/imaginary-paid-ritual");
const unknownPage = await unknownPuja.text();
if (![200, 404].includes(unknownPuja.status) ||
    !unknownPage.includes("Page not found") ||
    !/noindex/i.test(unknownPage)) {
  fail("unknown ritual fails closed", "Expected unindexable not-found page, received HTTP " + unknownPuja.status);
} else {
  pass("unknown ritual fails closed", "404 UI and noindex; status " + unknownPuja.status);
}
const partnerResponse = await expectStatus("/api/puja/partners", 200, undefined, "public reviewed-only Puja registry");
if (partnerResponse) {
  const body = await partnerResponse.json();
  if (!Array.isArray(body.data?.partners)) fail("puja registry", "expected reviewed partner array");
  else pass("puja registry", "safe empty/verified partner listing");
}

const aiStatusResponse = await expectStatus("/api/ai/status", 200, undefined, "AI readiness endpoint");
if (aiStatusResponse) {
  const body = await aiStatusResponse.json();
  if (body.data?.enabled !== false || body.data?.ready !== false) {
    fail("AI readiness payload", JSON.stringify(body));
  } else if (/key|secret|model/i.test(JSON.stringify(body))) {
    fail("AI readiness payload", "sensitive provider metadata exposed");
  } else {
    pass("AI readiness payload", "disabled and not ready without provider metadata");
  }
}

await expectStatus(
  "/api/ai/chat",
  403,
  { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: "hello" }] }) },
  "AI chat rejects mutation without CSRF"
);

const csrfResponse = await expectStatus("/api/csrf", 200, undefined, "CSRF token endpoint");
if (csrfResponse) {
  const csrfBody = await csrfResponse.json();
  const token = csrfBody.data?.csrfToken;
  const cookie = (csrfResponse.headers.get("set-cookie") ?? "").split(";")[0];
  if (!token || !cookie) {
    fail("CSRF token material", "token or cookie missing");
  } else {
    await expectStatus(
      "/api/ai/chat",
      503,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-csrf-token": token, cookie },
        body: JSON.stringify({ messages: [{ role: "user", content: "hello" }] })
      },
      "disabled AI chat fails closed"
    );
  }
}

await expectStatus("/api/admin/diagnose-gemini", 404, undefined, "Gemini diagnostics hidden from public");
await expectStatus("/api/admin/readiness", 404, undefined, "system readiness hidden from public");
await expectStatus(
  "/api/payments/razorpay/webhook",
  400,
  { method: "POST", headers: { "Content-Type": "application/json", "x-razorpay-signature": "invalid" }, body: "{}" },
  "Razorpay webhook bypasses CSRF but rejects invalid signature"
);


// Full public-catalogue GET-only inspection: not just the homepage or two sample cards.
// Runs exclusively against the CI disposable-db smoke server; never creates orders,
// contacts providers, changes production data, or assumes images are stock photos.
const topicSource = readFileSync("lib/puja/service-catalogue.ts", "utf8");
const startMarker = "Object.freeze([";
const startAt = topicSource.indexOf(startMarker);
const endAt = topicSource.indexOf("]);", startAt);
let topicRecords = [];
if (startAt < 0 || endAt < 0) {
  fail("complete Puja source inventory", "Puja catalogue block not found");
} else {
  try {
    topicRecords = JSON.parse(topicSource.slice(startAt + "Object.freeze(".length, endAt + 1));
    if (topicRecords.length !== 94 || new Set(topicRecords.map(t => t.id)).size !== 94) {
      fail("complete Puja source inventory", "Expected 94 distinct traditional Puja topics");
    } else {
      pass("complete Puja source inventory", "94 unique topics");
    }
  } catch (error) {
    fail("complete Puja source inventory", String(error));
  }
}
const shopSource = readFileSync("lib/manual-catalogue.ts", "utf8");
const productSlugs = [...shopSource.matchAll(/\bproduct\("([a-z0-9-]+)"/g)].map(m => m[1]);
if (productSlugs.length !== 12 || new Set(productSlugs).size !== 12) {
  fail("complete Shop source inventory", "Expected 12 distinct published seed products");
} else {
  pass("complete Shop source inventory", "12 unique seed products");
}
const directStart = shopSource.indexOf("const expansionGroups:");
let directSlugs = [];
const priceSource = readFileSync("lib/shop/owner-catalogue.ts","utf8");
const directPrices = new Map([...priceSource.matchAll(/^\s*"(nx-[a-z0-9-]+)":\s*\[(\d+),/gm)].map(m=>[m[1],Number(m[2])]));
try {
  const start=shopSource.indexOf("=",directStart),end=shopSource.indexOf(";\nconst expansionRules:",start);
  if(directStart<0||end<0)throw Error("Direct catalogue block missing");
  const groups=JSON.parse(shopSource.slice(start+1,end));
  directSlugs=groups.flatMap(group=>group[2].map(([name])=>"nx-"+name.toLowerCase().replace(/[’\']/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")));
  if(directSlugs.length!==100||new Set(directSlugs).size!==100)throw Error("Expected 100 unique direct sale items");
  if (directPrices.size !== 100 || directSlugs.some(slug=>!(directPrices.get(slug)>=100))) throw Error("Missing direct-sale price");
  pass("complete Shop direct inventory","100 unique priced entries");
}catch(error){fail("complete Shop direct inventory",String(error));}
const assetPaths = [...new Set([
  ...topicRecords.map(item => item.graphic),
  ...productSlugs.map(slug => "/shop/" + slug + "-illustration.svg")
])];
const catalogueChecks = [
  ...topicRecords.map(item => ({ path: "/pujas/" + encodeURIComponent(item.id), kind: "puja", marker: item.name })),
  ...productSlugs.map(slug => ({ path: "/shop/" + encodeURIComponent(slug), kind: "shop", marker: "Listed selling price includes delivery." })),
  ...directSlugs.map(slug => ({path:"/shop/"+encodeURIComponent(slug),kind:"shop",marker:"Listed selling price includes delivery.",price:directPrices.get(slug)})),
  {path:"/cart",kind:"cart",marker:"Shopping cart"},
  ...assetPaths.map(path => ({ path, kind: "svg", marker: "<svg" }))
];
let catalogueNext = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
  while (catalogueNext < catalogueChecks.length) {
    const item = catalogueChecks[catalogueNext++];
    try {
      const response = await request(item.path, { signal: AbortSignal.timeout(12000) });
      if (response.status !== 200) {
        fail("catalogue integrity " + item.path, "Expected HTTP 200, got " + response.status);
        continue;
      }
      const body = await response.text();
      const correct = item.kind === "puja"
        ? (body.includes("Coming Soon") || body.includes("जल्द आ रही हैं")) && !body.includes("Book Now")
        : item.kind === "shop" ? body.includes(item.marker) &&
          body.includes('aria-label="Add to cart"') && body.includes('aria-label="Order Now"') &&
          (!item.price || body.includes('data-unit-price="' + item.price + '"')) &&
          !body.includes('id="shop-product-') && !body.includes("Purchase unavailable") &&
          !/<meta[^>]*name="robots"[^>]*content="[^"]*noindex/i.test(body) &&
          /<meta[^>]*name="robots"[^>]*content="index, follow"/i.test(body)
        : body.includes(item.marker);
      if (!correct) {
        fail("catalogue integrity " + item.path, "Expected archived Puja redirect or live " + item.kind + " content");
      } else {
        pass("catalogue integrity " + item.path, item.kind === "puja"
          ? "legacy Puja detail redirects to Coming Soon"
          : "HTTP 200; expected " + item.kind + " content");
      }
    } catch (error) {
      fail("catalogue integrity " + item.path, error instanceof Error ? error.message : String(error));
    }
  }
}));

// Actual HTTP ingress regression. Keep the reviewed calculation route byte-identical.
for (const query of [
  "zodiac=taurus&zodiac=aries",
  "zodiac=aries&zodiac=aries",
  "zodiac=aries&period=weekly&period=daily",
  "zodiac=aries&locale=hi&locale=en",
  "zodiac=aries&period=yearly&year=2025&year=2027",
  "zodiac=aries&%7Aodiac=taurus",
  "zodiac=aries&locale=&locale=en"
]) {
  const label = "mobile horoscope duplicate rejection " + query;
  const response = await expectStatus("/api/mobile/horoscope?" + query, 422, undefined, label);
  if (!response) continue;
  const body = await response.json().catch(() => null);
  if (body?.error !== "Select a valid zodiac sign and period." ||
      response.headers.get("cache-control") !== "no-store" ||
      response.headers.get("x-content-type-options") !== "nosniff") fail(label + " response contract", "Expected bounded JSON error and security headers");
  else pass(label + " response contract");
}
for (const locale of ["en", "hi", "hinglish"]) {
  const label = "mobile horoscope unambiguous request " + locale;
  const response = await expectStatus("/api/mobile/horoscope?zodiac=aries&period=daily&locale=" + locale, 200, undefined, label);
  if (!response) continue;
  const body = await response.json().catch(() => null);
  if (body?.data?.zodiac !== "aries" || body?.data?.period !== "daily" ||
      body?.data?.contentLocale !== locale ||
      response.headers.get("x-naksharix-calculation-scope") !== "sign_guidance" ||
      !response.headers.get("x-naksharix-calculation-contract") ||
      response.headers.get("content-language") !== (locale === "hinglish" ? "hi-Latn" : locale)) fail(label + " response contract", "Reviewed sign-guidance and language contract changed");
  else pass(label + " response contract");
}

for (const result of passes) console.log(`PASSED: ${result.name}${result.detail ? ` - ${result.detail}` : ""}`);
for (const result of failures) console.log(`FAILED: ${result.name} - ${result.detail}`);
console.log(`\nHTTP smoke summary: ${JSON.stringify({ PASSED: passes.length, FAILED: failures.length })}`);
if (failures.length) process.exit(1);
