import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium, expect } = require("@playwright/test");
const base = new URL(process.env.NAKSHARIX_REGISTRATION_BROWSER_BASE_URL || "http://localhost:3100");
if (base.protocol !== "http:" || base.username || base.password || !["127.0.0.1", "localhost"].includes(base.hostname)) {
  throw new Error("Registration continuation regression requires a loopback development app.");
}
// Next's loopback middleware redirects use localhost. Start at that same
// origin so the strict request allowlist and language cookie survive the hop.
base.hostname = "localhost";
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {})
});
const cases = [];
try {
  for (const locale of ["en", "hi", "hinglish"]) for (const role of ["ASTROLOGER", "CONSULTANT"]) {
    const context = await browser.newContext();
    try {
      await context.addCookies([{ name: "naksharix-language", value: locale, url: base.origin }]);
      await context.addInitScript(value => {
        localStorage.setItem("naksharix-language", value);
        // The explicit professional link must override a previously saved user intent.
        localStorage.setItem("naksharix-role-intent", "USER");
      }, locale);
      const page = await context.newPage();
      const mutations = [], unexpectedMutations = [], errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("**/*", async route => {
        const request = route.request(), url = new URL(request.url());
        if (url.origin !== base.origin) return route.abort();
        if (url.pathname === "/astrologer/profile" && request.isNavigationRequest()) {
          return route.fulfill({ contentType: "text/html", body: "<!doctype html><html><body><h1>Synthetic profile destination</h1></body></html>" });
        }
        if (url.pathname.startsWith("/api/")) {
          const reply = (status, body) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
          if (url.pathname === "/api/csrf") return reply(200, { data: { csrfToken: "synthetic-continuation-token" } });
          if (request.method() === "POST" && url.pathname === "/api/auth/signup") {
            mutations.push({ path: url.pathname, body: request.postDataJSON(), csrf: request.headers()["x-csrf-token"] });
            return reply(201, { data: { user: { id: "synthetic-user", role }, verificationRequired: true, deliverySent: false } });
          }
          if (request.method() === "POST" && url.pathname === "/api/auth/otp/verify") {
            const body = request.postDataJSON();
            mutations.push({ path: url.pathname, body });
            return reply(200, { data: { verified: true, user: { id: "synthetic-user", email: body.email, effectiveRole: role } } });
          }
          if (!["GET", "HEAD", "OPTIONS"].includes(request.method())) unexpectedMutations.push({ path: url.pathname, method: request.method() });
          if (url.pathname === "/api/auth/session") return reply(200, null);
          return reply(401, { error: "Synthetic unauthenticated browser" });
        }
        return route.continue();
      });

      await page.goto(new URL("/astrologer/onboarding", base).href, { waitUntil: "domcontentloaded", timeout: 90_000 });
      await expect(page).toHaveURL(url => url.pathname === "/signup" && url.searchParams.get("role") === "professional" && url.searchParams.get("redirectTo") === "/astrologer/profile");
      await expect(page.locator("#professionalRole")).toHaveValue("ASTROLOGER");
      await expect(page.locator("#name")).toBeEnabled();
      await page.locator("#professionalRole").selectOption(role);
      await page.locator("#name").fill("Synthetic Reader");
      const email = "synthetic.reader@example.invalid";
      await page.locator("#email").fill(email);
      await page.locator("#password").fill("SyntheticOnly!7352");
      await page.locator("form").filter({ has: page.locator("#password") }).locator("button[type=submit]").click();
      await expect(page).toHaveURL(new URL("/verify-email", base).href, { timeout: 45_000 });
      await expect(page.locator("#verification-email")).toHaveValue(email);
      assert.deepEqual(mutations.map(item => item.path), ["/api/auth/signup"]);
      assert.equal(mutations[0].body.role, role);
      assert.equal(mutations[0].body.locale, locale);
      assert.equal(mutations[0].csrf, "synthetic-continuation-token");
      assert.equal(await page.evaluate(() => sessionStorage.getItem("naksharix-verification-return")), "/astrologer/profile");
      assert.equal(await page.evaluate(() => sessionStorage.getItem("naksharix-otp-delivery-sent")), "false");

      await page.locator("#verification-code").fill("123456");
      await page.locator("form").filter({ has: page.locator("#verification-code") }).locator("button[type=submit]").click();
      await expect(page.getByRole("heading", { name: "Synthetic profile destination" })).toBeVisible();
      await expect(page).toHaveURL(new URL("/astrologer/profile", base).href);
      assert.deepEqual(mutations.map(item => item.path), ["/api/auth/signup", "/api/auth/otp/verify"]);
      assert.deepEqual(mutations[1].body, { email, code: "123456" });
      assert.equal(await page.evaluate(() => sessionStorage.getItem("naksharix-verification-return")), null);
      assert.equal(await page.evaluate(() => sessionStorage.getItem("naksharix-pending-email")), null);
      assert.deepEqual(unexpectedMutations, []);
      assert.deepEqual(errors, []);
      cases.push({ locale, role, canonicalSignupUsed: true, verificationRequired: true, profileReturnPreserved: true, interceptedMutations: mutations.length });
    } finally { await context.close(); }
  }
  const result = { cases: cases.length, passed: cases, scope: "Actual local Next pages, hydration, role query, AuthForm and EmailVerificationForm; intercepted signup/OTP responses and synthetic profile destination. No backend account, session or email is created; provider acceptance is outside this test." };
  if (process.env.NAKSHARIX_REGISTRATION_BROWSER_QA_OUTPUT) fs.writeFileSync(process.env.NAKSHARIX_REGISTRATION_BROWSER_QA_OUTPUT, JSON.stringify(result, null, 2));
  console.log("REGISTRATION_CONTINUATION_BROWSER_PASS " + JSON.stringify(result));
} finally { await browser.close(); }
