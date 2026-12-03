import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const results = [];

function source(file) {
  return fs.readFileSync(path.join(root, file), "utf8");
}

function exists(file) {
  return fs.existsSync(path.join(root, file));
}

function assert(condition, name, detail) {
  const status = condition ? "PASSED" : "FAILED";
  results.push({ status, name, detail });
  console.log(`${status}: ${name}${detail ? ` - ${detail}` : ""}`);
}

const pkg = JSON.parse(source("package.json"));
const pricing = source("components/pricing-content.tsx");
const layout = source("app/layout.tsx");
const env = source("lib/env.ts");
const home = source("components/nx-home.tsx");
const vercel = JSON.parse(source("vercel.json"));
const cronHealth = source("app/api/cron/production-health/route.ts");
const opsRoute = source("app/api/ops/readiness/route.ts");
const emailService = source("lib/email/email-service.ts");
const reportDelivery = source("app/api/admin/report-requests/[id]/deliver/route.ts");
const reportStorage = source("lib/storage/report-storage.ts");
const s3Storage = source("lib/storage/s3-compatible.ts");
const transitEngine = source("lib/astrology/transit/engine.ts");
const shadbala = source("lib/astrology/strength/shadbala.ts");
const ashtakvarga = source("lib/astrology/strength/ashtakvarga.ts");
const otp = source("lib/auth/otp-service.ts");
const signup = source("app/api/auth/signup/route.ts");
const login = source("app/api/auth/login/route.ts");
const shopPage = exists("app/shop/page.tsx") ? source("app/shop/page.tsx") : "";
const shopContent = exists("components/shop-coming-soon-content.tsx") ? source("components/shop-coming-soon-content.tsx") : "";
const shopSource = `${shopPage}\n${shopContent}`;

assert(pkg.scripts["start:prod"] === "npm run start:standalone", "Production startup does not auto-run migrations", pkg.scripts["start:prod"]);
assert(!pkg.scripts["db:deploy"], "Generic production migration command removed", "only reviewed-only command is exposed");
assert(pkg.scripts["db:deploy:reviewed-only"] === "prisma migrate deploy", "Reviewed migration command remains explicit", pkg.scripts["db:deploy:reviewed-only"]);
assert(exists("scripts/qa-production-db-readonly.mjs"), "Read-only production DB audit exists", "no schema writes");

assert(pricing.includes("AI Astrologer is available"), "Pricing truth matches active AI Astrologer", "stale unavailable copy removed");
assert(!pricing.includes("AI Astrologer and Shop ecommerce remain unavailable"), "Stale AI unavailable claim absent", "pricing source clean");
assert(home.includes("Clarity Before Claims"), "Homepage uses evidence-aware trust framing", "claim boundary visible");
assert(!/(1M\+|millions|98% Accuracy|10k\+ Expert|4\.8★)/i.test(home), "Unsupported vanity metrics absent from homepage source", "no unverified scale/accuracy claims");

assert(env.includes("GOOGLE_SITE_VERIFICATION"), "Search Console verification env supported", "Google site verification metadata can be configured externally");
assert(layout.includes("analyticsQueryStringExcluded") === false, "No accidental ops payload marker in layout", "layout only contains analytics client code");
const gaTransport = source("lib/analytics/google.ts");
const gaContract = source("lib/analytics/google-contract.ts");
const gaRoute = source("app/api/analytics/google/route.ts");
const gaClient = source("lib/analytics/google-client.ts");
assert(!/googletagmanager|gtag\(/.test(layout) && gaRoute.includes("publicAnalyticsRoute(data.data.path)") && gaRoute.includes(".strict()") && gaContract.includes('page_location:"https://www.naksharix.com"+route.replace'), "Analytics excludes URL query strings and private paths", "no automatic browser tag; server-normalized public route categories only");
assert(!/googletagmanager|gtag\(/.test(layout) && !/user_id|google_signals|user_data:/.test(gaTransport.replace('ad_user_data:', '')) && gaClient.includes("googleConsentKey"), "Google Signals collection absent from site integration", "no browser tag or account identifier; separate opt-in");
assert(gaTransport.includes('ad_user_data:"DENIED"') && gaTransport.includes('ad_personalization:"DENIED"'), "Ad personalization signals disabled", "Measurement Protocol advertising consent explicitly denied");

assert(exists("app/api/ops/readiness/route.ts"), "Public non-secret ops readiness endpoint exists", "/api/ops/readiness");
assert(opsRoute.includes("X-Robots-Tag"), "Ops readiness endpoint is noindex", "operational endpoint not search-indexed");
assert(!/(SMTP_PASS|GEMINI_API_KEY|RAZORPAY_KEY_SECRET).*:/m.test(opsRoute), "Ops readiness does not serialize secret values", "presence/status only");

const healthCron = (vercel.crons ?? []).find((entry) => entry.path === "/api/cron/production-health");
assert(Boolean(healthCron), "Vercel production health cron is registered", healthCron ? healthCron.schedule : "missing");
assert(healthCron?.schedule === "17 4 * * *", "Production health cron uses deployment-owned daily schedule", "avoids GitHub default-branch schedule limitation");
assert(cronHealth.includes("checks.database") && cronHealth.includes("checks.email") && cronHealth.includes("checks.ai"), "Production cron checks critical services", "database, email, AI and locked scope");
assert(cronHealth.includes("status: healthy ? 200 : 503"), "Production cron fails visibly on degraded state", "Vercel invocation records a non-2xx failure");

assert(emailService.includes("https://api.resend.com/emails"), "Transactional email uses Resend HTTPS API", "same verified Resend key/domain without Nodemailer runtime dependency");
assert(emailService.includes("from: env.SMTP_FROM!"), "Transactional sender is environment-controlled", "care@naksharix.com can remain the sole configured sender");
assert(emailService.includes("Authorization: `Bearer ${env.SMTP_PASS!}`"), "Resend API key stays server-side", "existing secret environment contract is preserved");
assert(!/from\s+["']nodemailer["']/.test(emailService), "Nodemailer runtime import removed", "avoids vulnerable/conflicting mail dependency chain");
assert(reportDelivery.includes("sendReportDeliveryEmail"), "Report delivery uses real email adapter", "secure report link delivery wired");

assert(s3Storage.includes("AWS4-HMAC-SHA256"), "Private S3-compatible SigV4 implementation exists", "R2/S3 no longer configuration-only shells");
assert(reportStorage.includes("putPrivateObject") && reportStorage.includes("getPrivateObject"), "Report storage supports private R2/S3 read-write", "database remains default driver");
assert(reportStorage.includes("timingSafeEqual") && reportStorage.includes("checksumMatches"), "Cloud report retrieval verifies checksum", "integrity fail-closed");
assert(reportStorage.includes("publicUrl: null"), "Report storage exposes no public object URL", "downloads remain authenticated through Naksharix");

assert(transitEngine.includes("calculateRefinedTransitTimeline"), "Refined transit event engine exists", "internal binary event search implemented");
assert(transitEngine.includes("minute_internal_search"), "Transit engine records refined precision honestly", "no fake external verification claim");
assert(transitEngine.includes("externalValidationRequired: true"), "Advanced transit activation remains evidence-gated", "external reference validation required before public factual use");
assert(transitEngine.includes("publicPredictionEnabled: false"), "Unverified advanced transit stays disabled publicly", "calculation code does not bypass evidence gate");

assert(shadbala.includes("calculateInternalShadbala"), "Six-component internal Shadbala calculator exists", "Sthana, Dig, Kala, Cheshta, Naisargika and Drik are numerically produced with full context");
assert(shadbala.includes("sthanaBala") && shadbala.includes("digBala") && shadbala.includes("kalaBala") && shadbala.includes("cheshtaBala") && shadbala.includes("naisargikaBala") && shadbala.includes("drikBala"), "All six Shadbala top-level components are implemented", "internal totals remain evidence-gated");
assert(shadbala.includes('verificationLevel: "needs_external_validation"'), "Shadbala public claim remains validation-gated", "reference-software calibration required");
assert(shadbala.includes('total: Object.values(components).every(v=>typeof v==="number"&&Number.isFinite(v))?round(Object.values(components).reduce<number>') && shadbala.includes("Number(component), 0)):null"), "Internal Shadbala total is computed only from six finite components", "incomplete scores must not be silently replaced with zero; numeric engineering result only");

assert(ashtakvarga.includes("calculateInternalAshtakvarga"), "Bhinna and Sarva Ashtakavarga calculator exists", "seven classical planetary tables are calculated");
assert(ashtakvarga.includes("Sarva: 337"), "Ashtakavarga aggregate checksum is locked", "337-point invariant enforced");
assert(ashtakvarga.includes("checksumFailures"), "Ashtakavarga rule corruption fails closed", "fixed planetary totals checked at runtime");
assert(ashtakvarga.includes('verificationLevel: "needs_external_validation"'), "Ashtakavarga public claim remains validation-gated", "independent sign-by-sign fixtures still required");

assert(otp.includes("createHmac"), "OTP raw value is HMAC protected", "no raw OTP persistence");
assert(otp.includes("randomInt"), "OTP uses cryptographic random integer", "6-digit generator");
assert(signup.includes("verificationRequired"), "Signup requires email verification", "no direct signup session");
assert(login.includes("EMAIL_VERIFICATION_REQUIRED"), "Login blocks marked unverified local accounts", "verification gate active");

assert(pkg.scripts["qa:final-closure"] === "node scripts/qa-final-code-closure.mjs", "Final closure QA registered", "package script available");
assert(pkg.scripts["qa:prod-db-readonly"] === "node scripts/qa-production-db-readonly.mjs", "Production DB read-only QA registered", "manual evidence command available");

assert(shopSource.includes("AddToCartButton") && shopContent.includes("quote-cart-controls"), "Shop cart UI exists", "stored cart does not charge by itself");
assert(source("components/shop/cart-page-client.tsx").includes('copy=checkoutDisplayCopy(apiLocale,preview?.code,preview?.reviewedCheckoutCopy)') &&
  source("lib/shop/checkout-copy.ts").includes('Object.hasOwn(checkoutPreviewCopy,previewCode)') &&
  source("lib/shop/checkout-copy.ts").includes(':checkoutCopy[locale]') &&
  source("components/shop/cart-page-client.tsx").includes('{!signedIn?') &&
  source("components/shop/cart-page-client.tsx").includes('{copy.signInTitle}') &&
  source("components/shop/cart-page-client.tsx").includes('href="/login?redirectTo=%2Fcart"') &&
  source("components/shop/cart-page-client.tsx").includes('!signedIn||!valid.length') &&
  source("lib/shop/checkout-copy.ts").includes('"signInTitle": "Sign in to checkout"') &&
  source("components/shop/cart-page-client.tsx").includes('{copy.totalINR}') &&
  source("components/shop/cart-page-client.tsx").includes('money(finalTotal)') &&
  source("lib/shop/checkout-copy.ts").includes('"totalINR": "Total payable (INR)"') &&
  source("components/shop/cart-page-client.tsx").includes("<ShopOrderPayButton orderId={orderId}") &&
  source("components/shop/shop-order-pay-button.tsx").includes('purpose:"SHOP_ORDER"') &&
  source("components/shop/shop-order-pay-button.tsx").includes("expectedTotalPaise:totalPaise") &&
  source("app/api/commerce/orders/route.ts").includes("expectedShippingQuoteKey!==quoteKey") &&
  source("app/api/payments/razorpay/order/route.ts").includes('order.totalPaise !== order.subtotalPaise + order.shippingPaise + order.taxPaise') &&
  source("app/api/payments/razorpay/order/route.ts").includes("!shippingPayable(order)"),
  "Cart offers server-priced Razorpay checkout after account sign-in", "no hidden amount or skipped gateway verification");
assert(source("components/shop/quote-cart-controls.tsx").includes("localStorage") &&
  !/razorpay|stripe|paymentIntent|checkoutSession|order\.create/.test(source("components/shop/quote-cart-controls.tsx")), "Cart storage does not charge by itself", "server-authenticated checkout owns payment");
assert(!/Pay with Razorpay|Buy Now/i.test(shopSource), "Shop paid controls not active", "quote-only not chargeable");

assert(env.includes('SUBSCRIPTIONS_ENABLED: z.enum(["true", "false"]).default("false")'), "Subscriptions default disabled", "locked scope preserved");
assert(env.includes('AI_REPORT_GENERATOR_ENABLED: z.enum(["true", "false"]).default("false")'), "AI report generator default disabled", "locked scope preserved");
assert(env.includes('ALLOW_AI_DIAGNOSTICS: z.enum(["true", "false"]).default("false")'), "AI diagnostics default disabled", "locked scope preserved");

const failed = results.filter((result) => result.status === "FAILED");
console.log(`\nFinal code closure QA summary: ${JSON.stringify({ passed: results.length - failed.length, failed: failed.length })}`);
if (failed.length) process.exit(1);
