import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import Module, { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const resolve = Module._resolveFilename;
const load = Module._load;
const mail = [], provider = [], claims = [];
const state = { locale: "en", signedIn: false, unlocked: false, preview: false };
const account = { id: "synthetic-user", email: "customer@example.invalid" };
const booking = { id: "synthetic-booking", status: "SCHEDULED" };
const chart = { profile: { name: "Fixture" }, birthDetails: { dateOfBirth: "1990-01-15", timeOfBirth: "10:30", birthPlace: "Delhi, India" } };
const prisma = {
  supportTicket: { findUnique: async ({where}) => {
    assert.equal(where.id, "synthetic-ticket");
    return {user: {email: account.email, locale: state.locale}};
  } },
  user: { findUnique: async (query) => {
    assert.equal(query.where.id, account.id);
    assert.deepEqual(query.select, { email: true, locale: true });
    return { email: account.email, locale: state.locale };
  } },
  pujaBookingRequest: { findFirst: async (query) => {
    assert.deepEqual(query.where, { id: booking.id, userId: account.id });
    return booking;
  } },
  kundliReport: { findFirst: async ({ where }) => where.id === "synthetic-saved" && where.userId === account.id
    ? { id: where.id, reportJson: chart }
    : null }
};

globalThis.fetch = async () => { throw new Error("External providers are disabled in this harness"); };
Module._resolveFilename = function (name, ...args) {
  return resolve.call(this, name.startsWith("@/") ? path.resolve(name.slice(2)) : name, ...args);
};
const stubs = {
  "server-only": {},
  "@/lib/db": { prisma },
  "@/lib/env": { env: { NEXT_PUBLIC_APP_URL: "https://www.naksharix.com" } },
  "@/lib/auth/jwt": { getCurrentUser: async () => state.signedIn ? account : null },
  "@/lib/auth/permissions": { canBypassPayment: () => false },
  "@/lib/reports/saved-kundli-access": { savedKundliAccessMap: async (_owner, ids) => new Map([[ids[0], state.unlocked ? "UNLOCKED" : "LOCKED"]]) },
  "@/lib/cache": { cacheGet: async () => null, cacheSet: async () => {} },
  "@/lib/kundli/pdf-data": { normalizeKundliPdfData: (report) => report },
  "@/lib/pdf/kundli-renderer": { renderBundledKundliPdf: async (report, locale, type) => {
    if (report.profile.name === "RENDER_ERROR") throw new Error("Synthetic renderer failure");
    return Buffer.from(`%PDF-1.4\n${locale} ${type} ${report.profile.name}`);
  } },
  "@/lib/email/email-service": { getEmailReadiness: () => ({emailEnabled: true}), sendEmail: async (input) => { mail.push(input); return { sent: true }; } },
  "@/lib/monitoring/logger": { logger: { info() {}, warn() {} } },
  "@/lib/ai/gemini": { buildMemory: () => "", isGeminiConfigured: () => true, parseAstrologyChat: () => ({}) },
  "@/lib/ai/gemini-chat": { chatWithAstrologerAIStrict: async (request) => { provider.push(request); return "An isolated, complete response."; } },
  "@/lib/ai/feature-status": { isAiAstrologerEnabled: () => true },
  "@/lib/cache/redis-cache": { sharedRedisConfigured: () => true },
  "@/lib/rate-limit": { checkRateLimit: async () => null },
  "@/lib/ai/credit-ledger": {
    creditUsageEnabled: () => true,
    creditSchemaReady: async () => true,
    reserveAiCredit: async () => { claims.push("reserve"); return { kind: "reserved", id: "synthetic-reservation" }; },
    finishAiCredit: async (_user, _id, accepted) => { claims.push(accepted ? "accepted" : "released"); return true; }
  },
  "@/lib/ai/preview-response-language": { previewResponseLanguage: (locale) => state.preview && locale === "ar" ? { code: "ar", name: "Arabic" } : undefined },
  "@/lib/api": {
    ok: (data) => Response.json({ data }),
    fail: (error, status) => Response.json({ error }, { status }),
    validateJson: async (request, schema) => schema.parse(await request.json()),
    handleApiError: (error) => { throw error; }
  }
};
Module._load = function (name, ...args) {
  return Object.hasOwn(stubs, name) ? stubs[name] : load.call(this, name, ...args);
};
require.extensions[".ts"] = function (module, file) {
  module._compile(ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true
  } }).outputText, file);
};

const { POST: pdf } = require("@/app/api/kundli/pdf/route");
const { POST: chat } = require("@/app/api/ai/chat/route");
const { notifyCapturedPujaPayment, notifyProcessedPujaRefund } = require("@/lib/puja/payment-notifications");
const { notifyPujaRequestCreated } = require("@/lib/puja/request-notifications");
const { detectChatLanguage } = require("@/lib/ai/detect-chat-language");
const { kundliPdfErrorCopy, savedKundliActionCopy } = require("@/lib/kundli/download-copy");
const payment = { id: "synthetic-payment", userId: account.id, purpose: "PUJA_BOOKING", status: "PAID", amount: 1234.5, metadata: { pujaBookingId: booking.id } };
const send = (handler, body, cookie) => handler(new Request("http://localhost:3000/api/isolated", {
  method: "POST", headers: cookie ? { cookie: `naksharix-language=${cookie}` } : {}, body: JSON.stringify(body)
}));
let pdfCases = 0, emailCases = 0, aiCases = 0;

for (const locale of ["en", "hi", "hinglish"]) {
  const expected = kundliPdfErrorCopy(locale);
  for (const [body, cookie, signedIn, code, status] of [
    [{ language: "ar" }, locale, false, "invalidRequest", 400],
    [{ language: locale }, undefined, false, "missingPayload", 400],
    [{ language: locale, pdfType: "PREMIUM" }, "en", false, "signInRequired", 401],
    [{ language: locale, pdfType: "PREMIUM" }, "en", true, "savedReportRequired", 403],
    [{ language: locale, pdfType: "PREMIUM", savedReportId: "missing" }, "en", true, "savedReportNotFound", 404],
    [{ language: locale, pdfType: "PREMIUM", savedReportId: "synthetic-saved" }, "en", true, "entitlementRequired", 403],
    [{ language: locale, report: { ...chart, profile: { name: "RENDER_ERROR" } } }, "en", false, "generationFailed", 500]
  ]) {
    state.signedIn = signedIn;
    const response = await send(pdf, body, cookie);
    assert.equal(response.status, status);
    assert.deepEqual(await response.json(), { ok: false, error: expected[code], code });
    assert.equal(response.headers.get("cache-control"), "no-store");
    pdfCases++;
  }
  state.signedIn = true;
  state.unlocked = true;
  const response = await send(pdf, { pdfType: "PREMIUM", language: locale, savedReportId: "synthetic-saved", report: { ...chart, profile: { name: "Forged" } } });
  assert.match(await response.text(), new RegExp(`${locale} PREMIUM Fixture`));
  assert.equal(response.headers.get("content-type"), "application/pdf");
  assert.ok(savedKundliActionCopy(locale).confirmDelete);
  state.unlocked = false;
  pdfCases++;

  for (const [notify, key, marker] of [
    [() => notifyPujaRequestCreated({ id: booking.id, userId: account.id, topicId: "synthetic", topicName: "Puja catalogue name", city: "not-for-email" }), "puja-request-user-synthetic-booking", { en: "no payment due", hi: "अभी भुगतान देय नहीं है", hinglish: "abhi payment due nahi hai" }],
    [() => notifyCapturedPujaPayment(payment), "puja-captured-customer-synthetic-payment", { en: "payment verified", hi: "भुगतान सत्यापित", hinglish: "payment verify hua" }],
    [() => notifyProcessedPujaRefund(payment, "synthetic-refund"), "puja-refund-customer-synthetic-refund", { en: "refund processed", hi: "रिफंड संसाधित", hinglish: "refund process hua" }]
  ]) {
    state.locale = locale;
    mail.length = 0;
    await notify();
    assert.equal(mail.length, 1);
    assert.equal(mail[0].to, account.email);
    assert.equal(mail[0].idempotencyKey, key);
    assert.ok(mail[0].subject.includes(marker[locale]));
    assert.ok(mail[0].text.includes(booking.id) && mail[0].text.includes("https://www.naksharix.com/puja-bookings"));
    assert.ok(!mail[0].text.includes("not-for-email"));
    assert.equal(/\p{Script=Devanagari}/u.test(mail[0].text), locale === "hi");
    emailCases++;
  }
}

const { sendConsultationBookingEmail } = require("@/lib/consultations/booking-email");
for (const [locale, subjects] of Object.entries({
  en: ["Naksharix consultation confirmed", "Naksharix consultation request received"],
  hi: ["नक्षरिक्स पर आपके परामर्श की पुष्टि हुई", "नक्षरिक्स को आपका परामर्श अनुरोध मिला"],
  hinglish: ["Naksharix par aapki consultation confirm ho gayi", "Naksharix ko aapki consultation request mili"]
})) {
  for (const paymentRequired of [false, true]) {
    mail.length = 0;
    await sendConsultationBookingEmail({ to: account.email, bookingId: booking.id, customerName: "Synthetic customer",
      astrologerName: "Synthetic practitioner", scheduledAt: new Date("2026-12-02T20:50:00Z"), locale, paymentRequired });
    assert.equal(mail.length, 1);
    const receipt = mail[0];
    assert.equal(receipt.subject, subjects[Number(paymentRequired)]);
    assert.equal(receipt.to, account.email);
    assert.equal(receipt.idempotencyKey, "consultation-booked-" + booking.id);
    assert.ok(receipt.text.includes(booking.id) && receipt.text.includes("2:20") && receipt.text.includes("(IST)"));
    assert.ok(receipt.text.includes(locale === "hi" ? "दिसंबर" : "December"));
    emailCases++;
  }
}

const { allPujaTopics } = require("@/lib/puja/service-catalogue");
const { pujaReceiptTopic } = require("@/lib/puja/transaction-email-copy");
const catalogCoverage = {en: 0, hi: 0, hinglish: 0};
for (const item of allPujaTopics) {
  for (const locale of ["en", "hi", "hinglish"]) {
    state.locale = locale;
    mail.length = 0;
    await notifyPujaRequestCreated({id: booking.id, userId: account.id, topicId: item.id, topicName: item.name, city: "SYNTHETIC-PRIVATE-CITY"});
    assert.equal(mail.length, 1);
    const topic = pujaReceiptTopic(item.id, item.name, locale);
    assert.ok(mail[0].text.includes(topic.name) && !mail[0].text.includes("SYNTHETIC-PRIVATE-CITY"));
    if (topic.catalogueSpelling) {
      assert.equal(topic.name, item.name);
      assert.ok(mail[0].text.includes(locale === "hi" ? "सूची में दर्ज मूल नाम" : "catalog ki original spelling"));
    } else catalogCoverage[locale]++;
  }
}
assert.deepEqual(catalogCoverage, {en: 101, hi: 11, hinglish: 0});
assert.deepEqual(pujaReceiptTopic("govardhan-puja", "Renamed example", "hi"), {name:"Renamed example", catalogueSpelling:true});
assert.deepEqual(pujaReceiptTopic("govardhan-puja", "Govardhan Puja", "hi"), {name:"गोवर्धन पूजा", catalogueSpelling:false});
console.log("PUJA_RECEIPT_CATALOG_PASS", JSON.stringify({catalogItems:allPujaTopics.length,locales:3,rendered:allPujaTopics.length*3}));

const { reportDeliveryMessage, sendReportDeliveryEmail } = require("@/lib/reports/report-delivery-service");
const { notifyCustomerOfSupportReply } = require("@/lib/notifications/support-updates");
for (const [locale, title, supportSubject] of [
  ["en", "Personalized Astrology Report", "Naksharix Support: New response to your ticket"],
  ["hi", "व्यक्तिगत ज्योतिष रिपोर्ट", "Naksharix सहायता: आपके अनुरोध का नया उत्तर"],
  ["hinglish", "Aapki personalized jyotish report", "Naksharix Support: Aapki request ka naya reply"],
]) {
  state.locale = locale;
  mail.length = 0;
  const message = reportDeliveryMessage({
    id: "synthetic-report", reportSlug: "retired-synthetic-product", language: locale, fullName: "<Synthetic>",
  }, account.email);
  await sendReportDeliveryEmail(message);
  assert.equal(mail.length, 1);
  assert.equal(message.reportName, title);
  assert.ok(mail[0].text.includes(title) && mail[0].text.includes(message.downloadUrl));
  assert.ok(mail[0].html.includes(title) && mail[0].html.includes("&lt;Synthetic&gt;"));
  assert.ok(mail[0].html.includes(`lang="${locale === "hinglish" ? "hi-Latn" : locale}"`));
  assert.equal(mail[0].idempotencyKey, "naksharix/report-delivery/synthetic-report");
  assert.equal(mail[0].requireProviderReceipt, true);
  emailCases++;
  mail.length = 0;
  assert.equal(await notifyCustomerOfSupportReply("synthetic-ticket", "one"), "provider_accepted");
  assert.equal(mail.length, 1);
  assert.equal(mail[0].subject, supportSubject);
  assert.ok(mail[0].text.includes("synthetic-ticket") && mail[0].text.includes("https://www.naksharix.com/support"));
  assert.equal(mail[0].idempotencyKey, "naksharix/support-reply/synthetic-ticket/one");
  assert.ok(!mail[0].text.includes(account.email));
  emailCases++;
}

const chatMessages = (content) => [{ role: "user", content }];
for (const [question, expected] of [
  ["कृपया मेरी जन्म कुंडली समझाइए।", "hi"],
  ["Meri Kundli kaise samjhao?", "hinglish"],
  ["Please explain how the chart uses time.", "en"],
  ["माझी जन्मपत्रिका समजावून सांगा।", undefined],
  ["म तपाईंसँग प्रश्न सोध्न चाहन्छु।", undefined],
  ["ما هي تفاصيل برج الحمل؟", undefined],
  ["Ka", undefined],
  ["Please explain the chart.\n\nText attachment:\nकृपया मेरी कुंडली समझाइए।", "en"]
]) {
  assert.equal(detectChatLanguage(chatMessages(question)), expected);
  aiCases++;
}
assert.equal(detectChatLanguage([{ role: "user", content: "Mera Kundli kaise padhein?" }, { role: "assistant", content: "Please explain this." }]), "hinglish");
aiCases++;

for (const [body, preview, requested, providerLanguage, providerLocale] of [
  [{ language: "en", detectLanguage: true }, false, "hi", "Hindi", undefined],
  [{ language: "hinglish", detectLanguage: false }, false, "hinglish", "Hinglish", undefined],
  [{ language: "en" }, false, "en", "English", undefined],
  [{ language: "en", detectLanguage: true, responseLocale: "ar" }, true, "ar", "English", "ar"],
  [{ language: "en", detectLanguage: true, billing: "credit", consent: true, creditRequestId: "ca7350ab-3cb8-4a15-930a-28d6f80d7b79" }, false, "en", "English", undefined]
]) {
  state.signedIn = true;
  state.preview = preview;
  const response = await send(chat, { messages: chatMessages("कृपया मेरी कुंडली समझाइए।"), ...body });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).data.answerLanguageRequested, requested);
  assert.equal(provider.at(-1).language, providerLanguage);
  assert.equal(provider.at(-1).responseLocale, providerLocale);
  aiCases++;
}
const prior = provider.length;
state.preview = false;
assert.equal((await send(chat, { messages: chatMessages("test"), responseLocale: "ar" })).status, 422);
state.preview = true;
assert.equal((await send(chat, { messages: chatMessages("test"), responseLocale: "ar", billing: "credit" })).status, 422);
assert.equal(provider.length, prior);
assert.deepEqual(claims, ["reserve", "accepted"]);
aiCases += 2;
console.log("SCOPED_MULTILINGUAL_FLOW_PASS " + JSON.stringify({ pdfCases, emailCases, aiCases, externalRequests: 0 }));
