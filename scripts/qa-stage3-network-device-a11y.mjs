import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
const targetUrl = new URL(baseURL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(targetUrl.hostname), "Stage 3 browser QA requires a loopback server");
assert.ok(!targetUrl.username && !targetUrl.password, "Do not include credentials in PLAYWRIGHT_BASE_URL");

const outFile = path.resolve(process.env.STAGE3_A11Y_EVIDENCE_PATH ?? "artifacts/stage3-network-device-a11y-receipt.json");
const absolute = (route) => new URL(route, baseURL).toString();

async function checkInteractiveAndFormLabels(page, route) {
  const unnamedControls = await page.locator("button:visible, a:visible").evaluateAll((elements) =>
    elements
      .filter((el) => {
        const aria = el.getAttribute("aria-label")?.trim();
        const title = el.getAttribute("title")?.trim();
        const text = el.textContent?.trim();
        const imgAlt = el.querySelector("img")?.getAttribute("alt")?.trim();
        return !aria && !title && !text && !imgAlt;
      })
      .map((el) => el.outerHTML.slice(0, 180))
  );
  assert.deepEqual(unnamedControls, [], "Unnamed visible controls on " + route);

  const unlabeledInputs = await page.locator("input:visible, select:visible, textarea:visible").evaluateAll((elements) =>
    elements
      .filter((el) => {
        const type = (el.getAttribute("type") ?? "").toLowerCase();
        if (type === "hidden" || type === "submit" || type === "button") return false;
        const aria = el.getAttribute("aria-label")?.trim();
        const labelledBy = el.getAttribute("aria-labelledby")?.trim();
        const hasParentLabel = Boolean(el.closest("label")?.textContent?.trim());
        const id = el.getAttribute("id")?.trim();
        const hasForLabel = id ? Boolean(document.querySelector(`label[for="${CSS.escape(id)}"]`)?.textContent?.trim()) : false;
        return !aria && !labelledBy && !hasParentLabel && !hasForLabel;
      })
      .map((el) => el.outerHTML.slice(0, 180))
  );
  assert.deepEqual(unlabeledInputs, [], "Unlabeled visible form controls on " + route);
}

const receipt = {
  status: "RUNNING",
  baseURL,
  narrowMobileRoutes: [],
  slow3gRoutes: [],
  offlineRecovery: null,
  keyboardLandmarks: [],
  failures: [],
};

const browser = await chromium.launch({ headless: true });
try {
  // 1. Low-end narrow mobile viewport (360x640) + WCAG 2.1 AA audit
  const mobileCtx = await browser.newContext({
    viewport: { width: 360, height: 640 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  try {
    for (const route of ["/", "/reports", "/free-kundli", "/panchang", "/shop", "/privacy-policy", "/hi"]) {
      const page = await mobileCtx.newPage();
      const pageErrors = [];
      page.on("pageerror", (err) => pageErrors.push(err.message));
      try {
        const res = await page.goto(absolute(route), { waitUntil: "domcontentloaded", timeout: 60000 });
        const status = res?.status() ?? 0;
        assert.ok(status > 0 && status < 400, `Unexpected HTTP ${status} on ${route}`);
        await page.locator("h1").first().waitFor({ state: "visible", timeout: 20000 });
        const overflow = await page.evaluate(() => ({
          innerWidth: window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
        }));
        const routeFailures = [];
        if (overflow.scrollWidth > overflow.innerWidth + 2) {
          routeFailures.push({ check: "overflow", scrollWidth: overflow.scrollWidth, innerWidth: overflow.innerWidth });
        }
        try {
          await checkInteractiveAndFormLabels(page, route);
        } catch (err) {
          routeFailures.push({ check: "labels", error: err instanceof Error ? err.message : String(err) });
        }
        const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        const serious = axe.violations
          .filter((v) => v.impact === "critical" || v.impact === "serious")
          .map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(" ")) }));
        if (serious.length > 0) {
          routeFailures.push({ check: "wcag", serious });
        }
        if (pageErrors.length > 0) {
          routeFailures.push({ check: "pageErrors", pageErrors });
        }
        receipt.narrowMobileRoutes.push({
          route,
          status,
          scrollWidth: overflow.scrollWidth,
          wcagSeriousCount: serious.length,
          passed: routeFailures.length === 0,
        });
        if (routeFailures.length > 0) {
          receipt.failures.push({ phase: "narrowMobile", route, details: routeFailures });
        }
      } catch (err) {
        receipt.failures.push({ phase: "narrowMobile", route, error: err instanceof Error ? err.message : String(err) });
      } finally {
        await page.close();
      }
    }
    assert.deepEqual(
      receipt.failures,
      [],
      `Narrow mobile / WCAG 2.1 AA failures: ${JSON.stringify(receipt.failures)}`
    );
  } finally {
    await mobileCtx.close();
  }

  // 2. Slow-3G throttled navigation across core entry routes
  const slowCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    for (const route of ["/", "/reports", "/free-kundli", "/panchang"]) {
      const page = await slowCtx.newPage();
      const pageErrors = [];
      page.on("pageerror", (err) => pageErrors.push(err.message));
      const cdp = await slowCtx.newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 400,
        downloadThroughput: 50000,
        uploadThroughput: 25000,
      });
      try {
        const started = Date.now();
        const res = await page.goto(absolute(route), { waitUntil: "domcontentloaded", timeout: 90000 });
        assert.ok(res && res.status() < 400, `Slow-3G HTTP failure on ${route}: ${res?.status()}`);
        await page.locator("h1").first().waitFor({ state: "visible", timeout: 30000 });
        await page.locator("main").first().waitFor({ state: "visible", timeout: 15000 });
        assert.deepEqual(pageErrors, [], `Slow-3G page errors on ${route}: ${pageErrors.join("; ")}`);
        receipt.slow3gRoutes.push({ route, status: res.status(), elapsedMs: Date.now() - started });
      } finally {
        await page.close();
      }
    }

    // 3. Offline transition & reconnect recovery
    const offlinePage = await slowCtx.newPage();
    const offlinePageErrors = [];
    offlinePage.on("pageerror", (err) => offlinePageErrors.push(err.message));
    try {
      const initial = await offlinePage.goto(absolute("/"), { waitUntil: "domcontentloaded", timeout: 60000 });
      assert.ok(initial && initial.status() < 400);
      await slowCtx.setOffline(true);
      const offlineFetchFailed = await offlinePage.evaluate(async () => {
        try {
          await fetch("/api/health", { cache: "no-store" });
          return false;
        } catch {
          return true;
        }
      });
      let offlineThrown = false;
      try {
        await offlinePage.goto(absolute("/reports"), { waitUntil: "domcontentloaded", timeout: 10000 });
      } catch {
        offlineThrown = true;
      }
      assert.ok(offlineThrown && offlineFetchFailed, "Offline transition did not block network requests");
      await slowCtx.setOffline(false);
      const recovered = await offlinePage.goto(absolute("/reports"), { waitUntil: "domcontentloaded", timeout: 60000 });
      assert.ok(recovered && recovered.status() < 400, "Failed to recover after network reconnect");
      await offlinePage.locator("h1").first().waitFor({ state: "visible", timeout: 20000 });
      assert.deepEqual(offlinePageErrors, [], "Uncaught page errors during offline/reconnect test");
      receipt.offlineRecovery = { offlineBlocked: true, recoveredStatus: recovered.status() };
    } finally {
      await offlinePage.close();
    }

    // 4. Keyboard skip link + landmark + form labels on key interactive pages
    for (const route of ["/login", "/signup", "/reports", "/free-kundli"]) {
      const page = await slowCtx.newPage();
      try {
        const res = await page.goto(absolute(route), { waitUntil: "domcontentloaded", timeout: 60000 });
        assert.ok(res && res.status() < 400);
        const mainCount = await page.locator("main#main-content").count();
        assert.equal(mainCount, 1, `Expected single <main id="main-content"> on ${route}`);
        const skipHref = await page.getByRole("link", { name: "Skip to main content" }).getAttribute("href");
        assert.equal(skipHref, "#main-content", `Expected skip-to-main-content link on ${route}`);
        await checkInteractiveAndFormLabels(page, route);
        receipt.keyboardLandmarks.push({ route, mainLandmark: true, skipLink: true });
      } finally {
        await page.close();
      }
    }
  } finally {
    await slowCtx.close();
  }

  receipt.status = receipt.failures.length === 0 ? "PASS_STAGE3_NETWORK_DEVICE_A11Y" : "FAIL";
  console.log(JSON.stringify({ status: receipt.status, mobileCount: receipt.narrowMobileRoutes.length, slow3gCount: receipt.slow3gRoutes.length }));
} catch (err) {
  receipt.status = "FAIL";
  receipt.fatalError = err instanceof Error ? err.message : String(err);
  throw err;
} finally {
  await mkdir(path.dirname(outFile), { recursive: true });
  await writeFile(outFile, JSON.stringify(receipt, null, 2) + "\n");
  await browser.close();
}
