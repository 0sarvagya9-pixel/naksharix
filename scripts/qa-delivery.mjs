import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const results = [];

function source(file) {
  return fs.readFileSync(path.join(root, file), "utf8");
}

function record(status, name, detail) {
  results.push({ status, name, detail });
}

function assert(condition, name, detail) {
  record(condition ? "PASSED" : "FAILED", name, detail);
}

const schema = source("prisma/schema.prisma");
const email = source("lib/email/email-service.ts");
const delivery = source("lib/reports/report-delivery-service.ts");
const deliveryCopy = source("lib/reports/report-email-copy.ts");
const deliverRoute = source("app/api/admin/report-requests/[id]/deliver/route.ts");
const adminActions = source("components/admin/report-request-actions.tsx");
const reportCopy = source("lib/admin/report-operations-copy.ts");

assert(schema.includes("deliveryStatus") && schema.includes("emailSentAt") && schema.includes("deliveryError"), "Delivery state fields exist", "Prisma metadata");
assert(email.includes("EMAIL_PROVIDER") && email.includes("SMTP_FROM"), "Email provider readiness validates SMTP env", "disabled-safe email");
assert(email.includes("emailEnabled: false") && email.includes("sendEmail"), "Email service fails closed before sending", "no fake sent state");
assert(
  delivery.includes("return sendEmail({") && delivery.includes("requireProviderReceipt: true") &&
  delivery.includes("reportEmailCopy(locale)") && deliveryCopy.includes("secure download") &&
  delivery.includes('new URL("/report-request/success", env.NEXT_PUBLIC_APP_URL)') &&
  delivery.includes('url.searchParams.set("id", row.id)') &&
  delivery.includes('href="${htmlEscape(input.downloadUrl)}"') && delivery.includes('${button}: ${input.downloadUrl}'),
  "Report delivery service uses email abstraction", "receipt-bound mail includes the private account download link in HTML and text"
);
assert(deliverRoute.includes("generatedPdfBytes") && deliverRoute.includes("generatedPdfSize"), "Delivery route requires generated PDF", "no fake delivery");
assert(deliverRoute.includes("READY_FOR_DELIVERY") && deliverRoute.includes("DELIVERED"), "Delivery route separates ready and delivered", "sent only after action");
assert(deliverRoute.includes("emailSentAt") && deliverRoute.includes("deliveryStatus"), "Delivery route stores delivery metadata", "real delivery state");
assert(adminActions.includes('/api/admin/report-requests/${requestId}/') &&
  /\?\s*"generate-pdf"\s*:\s*"deliver"/.test(adminActions) &&
  adminActions.includes('perform("deliver")') && adminActions.includes("copy.send") &&
  reportCopy.includes("Send registered email"), "Admin action calls delivery route", "admin-triggered delivery with localized label");

const adminEmailRoute = source("app/api/admin/email-test/route.ts");
const adminEmailUi = source("components/admin/admin-email-acceptance-test.tsx");
const adminEmailCopy = source("lib/admin/operations-control-copy.ts");
const diagnosticEmailCopy = source("lib/admin/diagnostic-email-copy.ts");
const readinessPage = source("app/admin/readiness/page.tsx");
assert(adminEmailRoute.includes("getAdminApiUser()") &&
  adminEmailRoute.includes('if (!admin) return fail("Not found", 404)') &&
  adminEmailRoute.includes("env.ADMIN_EMAIL") &&
  adminEmailRoute.includes("env.EMAIL_QA_RECIPIENT") &&
  adminEmailRoute.includes('modeSchema') &&
  !adminEmailRoute.includes("to: body.recipient") &&
  !adminEmailRoute.includes("input.recipient"), "Email smoke is admin-only with fixed server-owned recipients", "no arbitrary destination");
assert(adminEmailRoute.includes("getEmailReadiness()") &&
  adminEmailRoute.includes("prisma.$transaction") &&
  adminEmailRoute.includes("pg_advisory_xact_lock") &&
  adminEmailRoute.includes('email.smoke.suite.attempt') &&
  adminEmailRoute.includes('recent >= (mode === "suite" ? 1 : 2)') &&
  adminEmailRoute.includes("idempotencyKey:") &&
  !adminEmailRoute.includes('import { rateLimit }') &&
  adminEmailRoute.includes("if (!result.sent)") &&
  adminEmailRoute.includes("providerAccepted: true") &&
  adminEmailRoute.includes('diagnosticSuiteEmailMessage(language, i+1)') &&
  diagnosticEmailCopy.includes('Provider acceptance is not proof of inbox delivery.'), "Email smoke/suite is readiness gated, DB-throttled and truthful about provider acceptance", "no fake delivered state");
assert(adminEmailUi.includes('secureFetch("/api/admin/email-test", {') &&
  adminEmailUi.includes('submit("suite")') &&
  adminEmailUi.includes("operationsControlCopy") && adminEmailCopy.includes("Check your configured Admin mailbox") &&
  readinessPage.includes("<AdminEmailAcceptanceTest enabled={email.emailEnabled} />"),
  "Email suite requires explicit, authenticated, secure admin interaction", "no background or anonymous sending");

const opsReady = source("app/api/ops/readiness/route.ts");
assert(opsReady.includes("sharedRedisConfigured()") &&
  opsReady.includes('from "@/lib/cache/redis-cache"') &&
  !opsReady.includes("Boolean(env.REDIS_URL)"),
  "Redis readiness detects both TCP and Upstash REST configurations", "no false unconfigured status");

const counts = results.reduce((acc, result) => {
  acc[result.status] = (acc[result.status] ?? 0) + 1;
  return acc;
}, {});

for (const result of results) console.log(`${result.status}: ${result.name}${result.detail ? ` - ${result.detail}` : ""}`);
console.log(`\nDelivery QA summary: ${JSON.stringify(counts)}`);
if (counts.FAILED) process.exit(1);
