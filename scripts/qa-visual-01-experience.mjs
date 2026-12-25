import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const pwSpec = process.env.PLAYWRIGHT_PATH ? pathToFileURL(process.env.PLAYWRIGHT_PATH).href : "playwright";
const { chromium } = await import(pwSpec).catch(() => import("@playwright/test"));
const axeSpec = process.env.AXE_PLAYWRIGHT_PATH ? pathToFileURL(process.env.AXE_PLAYWRIGHT_PATH).href : "@axe-core/playwright";
const { default: AxeBuilder } = await import(axeSpec);

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
const targetUrl = new URL(baseURL);
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(targetUrl.hostname), "VISUAL-01 QA requires a loopback server");
assert.ok(!targetUrl.username && !targetUrl.password, "Do not include credentials in PLAYWRIGHT_BASE_URL");

const outDir = path.resolve(process.env.VISUAL_01_EVIDENCE_DIR ?? "artifacts/visual-01-evidence");
await mkdir(outDir, { recursive: true });
const absolute = (route) => new URL(route, baseURL).toString();

const viewports = [
  { name: "desktop", viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false, routes: ["/", "/kundli", "/ai-astrologer", "/reports", "/free-kundli", "/panchang", "/shop", "/pujas", "/horoscope", "/login"] },
  { name: "tablet", viewport: { width: 768, height: 1024 }, isMobile: false, hasTouch: true, routes: ["/", "/kundli", "/ai-astrologer", "/reports", "/panchang", "/shop"] },
  { name: "mobile", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, routes: ["/", "/kundli", "/ai-astrologer", "/reports", "/free-kundli", "/panchang", "/shop", "/pujas", "/horoscope", "/login"] },
];

const receipt = {
  status: "RUNNING",
  requirement: "VISUAL-01",
  baseURL,
  viewportsChecked: [],
  orreryInteractive: null,
  liveAnimationProof: null,
  kundliPreviewVerified: false,
  navigationSurvivalVerified: false,
  reducedMotionVerified: false,
  screenshots: [],
  failures: [],
};

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
  args: ["--no-sandbox"],
});

try {
  for (const vp of viewports) {
    const context = await browser.newContext({
      viewport: vp.viewport,
      deviceScaleFactor: vp.isMobile ? 2 : 1,
      isMobile: vp.isMobile,
      hasTouch: vp.hasTouch,
    });
    const checkedRoutes = [];
    try {
      for (const route of vp.routes) {
        const page = await context.newPage();
        const pageErrors = [];
        page.on("pageerror", (err) => pageErrors.push(err.message));
        try {
          const res = await page.goto(absolute(route), { waitUntil: "domcontentloaded", timeout: 60000 });
          const status = res?.status() ?? 0;
          assert.ok(status > 0 && status < 400, `Unexpected HTTP ${status} on ${route} (${vp.name})`);
          await page.locator("h1").first().waitFor({ state: "visible", timeout: 20000 });
          await page.evaluate(async () => {
            try { await document.fonts.ready; } catch {}
          });
          if (route === "/kundli") {
            await page.locator('[data-report-locale-ready="true"]').first().waitFor({ state: "attached", timeout: 15000 }).catch(() => {});
          }

          const overflow = await page.evaluate(() => ({
            innerWidth: window.innerWidth,
            scrollWidth: document.documentElement.scrollWidth,
            hasProgressBar: Boolean(document.querySelector(".nx-scroll-progress")),
          }));

          const routeFailures = [];
          if (overflow.scrollWidth > overflow.innerWidth + 2) {
            routeFailures.push({ check: "overflow", scrollWidth: overflow.scrollWidth, innerWidth: overflow.innerWidth });
          }
          if (!overflow.hasProgressBar) {
            routeFailures.push({ check: "missingScrollProgressBar" });
          }
          if (pageErrors.length > 0) {
            routeFailures.push({ check: "pageErrors", pageErrors });
          }

          const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
          const serious = axe.violations
            .filter((v) => v.impact === "critical" || v.impact === "serious")
            .map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(" ")) }));
          if (serious.length > 0) {
            routeFailures.push({ check: "wcag21aa", serious });
          }

          if (vp.name === "desktop" && route === "/") {
            const orrery = page.getByTestId("interactive-zodiac-orrery");
            await orrery.scrollIntoViewIfNeeded();
            await orrery.waitFor({ state: "visible", timeout: 15000 });

            // UI-02: Verify custom vector SVG zodiac glyphs (12 icons, zero browser Unicode emoji chars)
            const vectorCheck = await orrery.evaluate((root) => {
              const svgCount = root.querySelectorAll(".nx-orrery-sign-btn svg").length;
              const text = root.textContent ?? "";
              const hasEmoji = /[\u2648-\u2653]/.test(text);
              return { svgCount, hasEmoji };
            });
            assert.equal(vectorCheck.svgCount, 12, "Expected 12 custom SVG glyphs on Zodiac wheel buttons");
            assert.equal(vectorCheck.hasEmoji, false, "Zodiac wheel must not use raw Unicode zodiac emojis");

            // Phase 3 Multi-Frame Animation Proof (playing -> transform deltas across frames)
            const sampleTransforms = () =>
              page.evaluate(() => ({
                slow: getComputedStyle(document.querySelector(".nx-orbit-spin-slow")).transform,
                med: getComputedStyle(document.querySelector(".nx-orbit-spin-med")).transform,
                fast: getComputedStyle(document.querySelector(".nx-orbit-spin-fast")).transform,
              }));
            const f1 = await sampleTransforms();
            await page.waitForTimeout(600);
            const f2 = await sampleTransforms();
            const playingMoved = f1.slow !== f2.slow && f1.med !== f2.med && f1.fast !== f2.fast;
            assert.ok(playingMoved, `Expected concentric orbits to animate across frames: ${JSON.stringify({ f1, f2 })}`);

            const detailCard = page.getByTestId("orrery-detail-card");
            const initialHeading = await detailCard.locator("h3").textContent();
            const leoChip = orrery.locator("button.nx-orrery-chip", { hasText: "Leo" });
            await leoChip.click();
            const updatedHeading = await detailCard.locator("h3").textContent();
            const updatedText = await detailCard.textContent();
            assert.ok(updatedHeading?.includes("Leo") && updatedText?.includes("Surya (Sun)"), "Orrery sign click did not update detail card");

            const toggleBtn = orrery.locator("button.nx-orrery-toggle");
            const pressedBefore = await toggleBtn.getAttribute("aria-pressed");
            await toggleBtn.click();
            const pressedAfter = await toggleBtn.getAttribute("aria-pressed");
            assert.notEqual(pressedBefore, pressedAfter, "Orrery pause/play toggle did not change aria-pressed");

            // Verify paused animation stays frozen across frames (after compositor frame commits)
            await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
            const pausedState = await page.evaluate(() => getComputedStyle(document.querySelector(".nx-orbit-spin-fast")).animationPlayState);
            assert.equal(pausedState, "paused", "Fast orbit animationPlayState must be paused");
            const p1 = await sampleTransforms();
            await page.waitForTimeout(350);
            const p2 = await sampleTransforms();
            assert.equal(p1.fast, p2.fast, "Fast orbit must stay frozen when Pause Orbits is active");
            await toggleBtn.click(); // resume for screenshot clarity

            receipt.liveAnimationProof = {
              vectorSvgCount: vectorCheck.svgCount,
              zeroRawEmojis: !vectorCheck.hasEmoji,
              playingMoved,
              pausedFrozen: p1.fast === p2.fast,
            };
            receipt.orreryInteractive = {
              initialHeading: initialHeading?.trim(),
              updatedHeading: updatedHeading?.trim(),
              pressedBefore,
              pressedAfter,
            };

            const shotOrrery = path.join(outDir, "desktop-orrery.png");
            await orrery.screenshot({ path: shotOrrery });
            receipt.screenshots.push(path.basename(shotOrrery));
          }

          if (vp.name === "desktop" && route === "/kundli") {
            const preview = page.getByTestId("kundli-chart-preview");
            await preview.waitFor({ state: "visible", timeout: 15000 });
            const previewInfo = await preview.evaluate((node) => ({
              polygonCount: node.querySelectorAll('polygon[role="button"]').length,
              hasLegacyOm: (node.textContent ?? "").includes("ॐ"),
            }));
            assert.equal(previewInfo.polygonCount, 12, "Free Kundli blueprint must render 12 interactive houses");
            assert.equal(previewInfo.hasLegacyOm, false, "Free Kundli blueprint must not render the old empty Om placeholder");
            await preview.locator('polygon[role="button"]').nth(9).click(); // House 10 Karma Bhava
            await preview.getByText("House 10 (X) · Karma Bhava").waitFor({ state: "visible", timeout: 5000 });
            receipt.kundliPreviewVerified = true;
          }

          if (
            (vp.name === "desktop" && ["/", "/kundli", "/ai-astrologer", "/reports", "/panchang"].includes(route)) ||
            (vp.name === "tablet" && route === "/") ||
            (vp.name === "mobile" && ["/", "/kundli"].includes(route))
          ) {
            const slug = route === "/" ? "home" : route.slice(1);
            const shotPath = path.join(outDir, `${vp.name}-${slug}.png`);
            await page.evaluate(() => window.scrollTo(0, 0));
            await page.waitForTimeout(200);
            await page.screenshot({ path: shotPath, fullPage: false });
            receipt.screenshots.push(path.basename(shotPath));
          }

          checkedRoutes.push({
            route,
            status,
            scrollWidth: overflow.scrollWidth,
            innerWidth: overflow.innerWidth,
            wcagSeriousCount: serious.length,
            passed: routeFailures.length === 0,
          });
          if (routeFailures.length > 0) {
            receipt.failures.push({ viewport: vp.name, route, details: routeFailures });
          }
        } finally {
          await page.close();
        }
      }
      receipt.viewportsChecked.push({ viewport: vp.name, size: vp.viewport, routes: checkedRoutes });
    } finally {
      await context.close();
    }
  }

  // Client-side navigation survival test (/ -> /kundli -> / -> check Orrery still animates)
  const navCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const page = await navCtx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(absolute("/"), { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.locator(".nx-a-hero").getByRole("link", { name: /Create Free Kundli/i }).click();
    await page.waitForURL(/\/kundli/, { timeout: 20000 });
    await page.getByTestId("kundli-chart-preview").waitFor({ state: "visible", timeout: 15000 });
    await page.locator('header nav[aria-label="Primary navigation"]').getByRole("link", { name: "Home" }).click();
    await page.waitForURL((url) => url.pathname === "/", { timeout: 20000 });
    const orrery = page.locator('[data-testid="interactive-zodiac-orrery"][data-hydrated="true"]');
    await orrery.waitFor({ state: "visible", timeout: 15000 });
    await orrery.scrollIntoViewIfNeeded();
    const n1 = await page.evaluate(() => getComputedStyle(document.querySelector(".nx-orbit-spin-fast")).transform);
    await page.waitForTimeout(450);
    const n2 = await page.evaluate(() => getComputedStyle(document.querySelector(".nx-orbit-spin-fast")).transform);
    assert.ok(n1 && n2 && n1 !== n2, "Orrery animation must continue after client-side navigation");
    assert.deepEqual(errors, [], `Client navigation produced page errors: ${JSON.stringify(errors)}`);
    receipt.navigationSurvivalVerified = true;
    await page.close();
  } finally {
    await navCtx.close();
  }

  // Verify prefers-reduced-motion honors reduced motion & initializes Orrery paused
  const rmCtx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce",
  });
  try {
    const page = await rmCtx.newPage();
    await page.goto(absolute("/"), { waitUntil: "load", timeout: 60000 });
    const orrery = page.locator('[data-testid="interactive-zodiac-orrery"][data-hydrated="true"]');
    await orrery.waitFor({ state: "visible", timeout: 15000 });
    await orrery.scrollIntoViewIfNeeded();
    const pressed = await orrery.locator("button.nx-orrery-toggle").getAttribute("aria-pressed");
    assert.equal(pressed, "true", "Orrery must start paused under prefers-reduced-motion: reduce");
    receipt.reducedMotionVerified = true;
    await page.close();
  } finally {
    await rmCtx.close();
  }

  assert.deepEqual(receipt.failures, [], `VISUAL-01 QA failures: ${JSON.stringify(receipt.failures)}`);
  receipt.status = "PASS_VISUAL_01_EXPERIENCE";
  await writeFile(path.join(outDir, "visual-01-receipt.json"), JSON.stringify(receipt, null, 2));
  console.log("PASS_VISUAL_01_EXPERIENCE=" + JSON.stringify({
    viewports: receipt.viewportsChecked.length,
    orreryInteractive: receipt.orreryInteractive,
    liveAnimationProof: receipt.liveAnimationProof,
    kundliPreviewVerified: receipt.kundliPreviewVerified,
    navigationSurvivalVerified: receipt.navigationSurvivalVerified,
    reducedMotionVerified: receipt.reducedMotionVerified,
    screenshots: receipt.screenshots,
  }));
} finally {
  await browser.close();
}
