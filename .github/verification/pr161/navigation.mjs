import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import transport from "./transport/direct-tls.cjs";
const { toolsRoot, appRoot, hostedOutputPath, browserLaunchOptions, apiRequestOptions, describeTransport } = transport;
const require = createRequire(import.meta.url);
const { chromium, firefox, request } = require(path.join(toolsRoot, "playwright"));
const { connectNativeFirefoxZoom } = await import(pathToFileURL(path.join(appRoot, "scripts/qa-native-firefox-zoom.mjs")).href);

// Scratch adaptation of the actual navigation acceptance: canonical production guest GET/HEAD only.
// Native text zoom applies only to the fresh isolated Firefox launched below.
const baseURL = "https://www.naksharix.com";
const expectedSha = process.env.EXPECTED_SHA ?? "";
const expectedBranch = process.env.EXPECTED_BRANCH ?? "complete-production-polish";
assert(process.env.LIVE_GO === "1" && /^[a-f0-9]{40}$/.test(expectedSha), "Live navigation requires coordinator GO and full EXPECTED_SHA; no production request made");
const targetURL = new URL(baseURL);
assert(targetURL.origin === "https://www.naksharix.com", "Canonical production origin only");
assert(!targetURL.username && !targetURL.password, "Do not put credentials in a browser QA URL");
const output = hostedOutputPath("navigation", process.env.QA_NAV_OUTPUT_DIR);
const marionettePort = Number(process.env.QA_MARIONETTE_PORT ?? 2828);
const phase = process.env.QA_NAV_PHASE ?? "all";
assert(["all", "keyboard", "zoom"].includes(phase), "Unknown QA_NAV_PHASE");
await mkdir(output, { recursive: true });
let assertions = 0;
const report = { baseURL, phase, expectedSha, expectedBranch, transport: describeTransport(), releaseChecks: [], blockedRequests: [], blockedWebSockets: [], pageErrors: [], pageErrorDetails: [], consoleErrorDetails: [], readinessEvents: [], startedAt: new Date().toISOString(), browserVersions: {}, mocks: [], cases: [] };
const check = (value, message) => { assert(value, message); assertions += 1; };
const delayFrame = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const expectedLang = { en: "en", hi: "hi", hinglish: "hi-Latn" };
const locales = Object.keys(expectedLang);
async function save() { await writeFile(path.join(output, "navigation-accessibility-results.json"), JSON.stringify({ ...report, assertions }, null, 2)); }
async function record(name, run) {
  const start = Date.now();
  try {
    const evidence = await run();
    report.cases.push({ name, passed: true, elapsedMs: Date.now() - start, evidence });
    console.log(`PASS ${name}`);
  } catch (error) {
    report.cases.push({ name, passed: false, elapsedMs: Date.now() - start, error: String(error?.stack ?? error) });
    console.error(`FAIL ${name}: ${error?.message ?? error}`);
  }
  await save();
}
async function newContext(browser, locale, viewport) {
  const context = await browser.newContext({ viewport, serviceWorkers: "block" });
  const safeURL = value => { const url=new URL(value);return url.origin+url.pathname; };
  await context.route("**/*", async route => {
    const req=route.request();
    if(!["GET","HEAD"].includes(req.method()) || (req.isNavigationRequest() && !req.frame().parentFrame() && new URL(req.url()).origin !== baseURL)) {
      report.blockedRequests.push({method:req.method(),url:safeURL(req.url())});
      return route.abort("blockedbyclient");
    }
    return route.continue();
  });
  await context.routeWebSocket(/.*/, async ws => {
    report.blockedWebSockets.push({url:safeURL(ws.url())});
    await ws.close({code:1008,reason:"Read-only production acceptance"});
  });
  context.on("page", page => {
    page.on("pageerror", error => {
      report.pageErrors.push(String(error));
      report.pageErrorDetails.push({ at: new Date().toISOString(), url: page.url(), message: String(error), stack: error.stack ?? null });
    });
    page.on("console", message => {
      if (message.type() === "error") report.consoleErrorDetails.push({ at: new Date().toISOString(), url: page.url(), message: message.text(), location: message.location() });
    });
  });
  await context.addCookies([{ name: "naksharix-language", value: locale, url: baseURL }]);
  await context.addInitScript(({ locale, origin }) => {
    if (location.origin !== origin) return;
    localStorage.setItem("naksharix-language", locale);
  }, { locale, origin: baseURL });
  return context;
}
async function ready(page, route) {
  const response = await page.goto(new URL(route, baseURL).href, { waitUntil: "domcontentloaded", timeout: 120_000 });
  check(response?.status() === 200, `Route ${route} returned ${response?.status()}`);
  await page.waitForFunction(() => document.querySelector('[data-nav-parent="horoscope"]')?.getAttribute("data-menu-ready") === "true");
  await page.evaluate(async () => { await document.fonts.ready; });
  await delayFrame(page);
}
async function active(page) {
  return page.evaluate(() => {
    const element = document.activeElement;
    return { label: element?.getAttribute("aria-label") ?? element?.textContent?.trim().slice(0, 80), role: element?.getAttribute("role"), selected: element?.getAttribute("aria-selected"), inDialog: !!document.querySelector("dialog[open]")?.contains(element) };
  });
}
async function focusedOption(page, index) {
  await page.waitForFunction((value) => document.querySelectorAll('[role="listbox"] [role="option"]')[value] === document.activeElement, index);
  check(await page.locator('[role="listbox"] [role="option"]').nth(index).evaluate((element) => element === document.activeElement), `Option ${index} did not receive native focus`);
}
async function verifyLanguageKeys(page, trigger, initialLocale) {
  const index = locales.indexOf(initialLocale);
  await trigger.focus();
  await page.keyboard.press("Enter");
  await focusedOption(page, index);
  check((await active(page)).selected === "true", "Opening did not focus the selected language");
  await page.keyboard.press("ArrowDown");
  await focusedOption(page, (index + 1) % locales.length);
  await page.keyboard.press("ArrowUp");
  await focusedOption(page, index);
  await page.keyboard.press("End");
  await focusedOption(page, 2);
  await page.keyboard.press("Home");
  await focusedOption(page, 0);
  await page.keyboard.press("ArrowUp");
  await focusedOption(page, 2);
  await page.keyboard.press("e");
  await focusedOption(page, 0);
  await page.keyboard.press("Escape");
  await page.waitForSelector('[role="listbox"]', { state: "detached" });
  check(await trigger.evaluate((element) => element === document.activeElement), "Language Escape did not restore its trigger");
}
async function drawerCase(browser, locale) {
  const context = await newContext(browser, locale, { width: 390, height: 844 });
  try {
    const page = await context.newPage();
    await ready(page, "/reports");
    const opener = page.getByRole("button", { name: "Open navigation menu", exact: true });
    await opener.click();
    const dialog = page.getByRole("dialog", { name: "Navigation menu", exact: true });
    await dialog.waitFor({ state: "visible" });
    check((await active(page)).label === "Close navigation menu", "Opening focus did not enter the drawer close control");
    check(await page.evaluate(() => {
      const background = document.querySelector('main a[href], main button, header a[href]');
      background?.focus();
      return document.querySelector("dialog[open]")?.contains(document.activeElement);
    }), "A background control received focus while the dialog was modal");
    const traversal = [];
    for (let index = 0; index < 12; index += 1) {
      await page.keyboard.press("Tab");
      const state = await active(page);
      check(state.inDialog, `Tab ${index + 1} left the drawer`);
      traversal.push(state.label);
    }
    const focusEdge = async (edge) => page.evaluate((which) => {
      const targets = [...document.querySelectorAll('dialog[open] a[href], dialog[open] button:not([disabled]), dialog[open] [tabindex="0"]')]
        .filter((element) => element.getClientRects().length && getComputedStyle(element).visibility === "visible" && element.tabIndex >= 0);
      const target = which === "first" ? targets[0] : targets.at(-1);
      target.focus();
      return targets.length;
    }, edge);
    const focusableCount = await focusEdge("last");
    await page.keyboard.press("Tab");
    check((await active(page)).inDialog, "Tab from the last drawer control escaped");
    await focusEdge("first");
    await page.keyboard.press("Shift+Tab");
    check((await active(page)).inDialog, "Shift+Tab from the first drawer control escaped");
    const language = dialog.getByRole("button", { name: "Language", exact: true });
    await verifyLanguageKeys(page, language, locale);
    check(await dialog.isVisible(), "Closing the nested language popup also closed the navigation dialog");
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    check(await opener.evaluate((element) => element === document.activeElement), "Drawer Escape did not restore the opener");
    check(await page.evaluate(() => document.body.style.overflow !== "hidden"), "Drawer close left body scrolling locked");
    await opener.click();
    await dialog.getByRole("button", { name: "Close navigation menu" }).click();
    check(await opener.evaluate((element) => element === document.activeElement), "Close button did not restore the opener");
    await opener.click();
    await dialog.locator('a[href="/shop"]').first().click();
    await page.waitForURL("**/shop");
    await dialog.waitFor({ state: "detached" });
    check(await page.evaluate(() => document.body.style.overflow !== "hidden"), "Route navigation left body scrolling locked");
    return { viewport: "390x844", initialFocus: "Close navigation menu", backgroundFocusBlocked: true, focusableCount, traversal, nestedEscapePreservedDrawer: true, escapeAndCloseReturnFocus: true, route: new URL(page.url()).pathname };
  } finally { await context.close(); }
}
async function languageCase(browser, locale) {
  const context = await newContext(browser, locale, { width: 1440, height: 900 });
  try {
    const page = await context.newPage();
    await ready(page, "/reports?qa=language#navigation-check");
    const trigger = page.locator("header").getByRole("button", { name: "Language", exact: true });
    await verifyLanguageKeys(page, trigger, locale);
    await trigger.focus();
    await page.keyboard.press("ArrowDown");
    await focusedOption(page, locales.indexOf(locale));
    await page.keyboard.press("ArrowDown");
    const selected = locales[(locales.indexOf(locale) + 1) % locales.length];
    await page.keyboard.press("Enter");
    await page.waitForFunction((language) => document.documentElement.lang === language, expectedLang[selected]);
    check(await page.locator('[role="listbox"]').count() === 0, "Selection did not close the popup");
    check(new URL(page.url()).search === "?qa=language" && new URL(page.url()).hash === "#navigation-check", "Selection lost query/hash state");
    await trigger.focus();
    await page.keyboard.press("Enter");
    await focusedOption(page, locales.indexOf(selected));
    await page.keyboard.press("Tab");
    await page.waitForSelector('[role="listbox"]', { state: "detached" });
    check((await active(page)).label === "Toggle dark and light mode", "Tab did not continue to the next header control");
    return { initialLocale: locale, selectedLocale: selected, documentLang: await page.locator("html").getAttribute("lang"), queryAndHashPreserved: true, tabExit: "Toggle dark and light mode" };
  } finally { await context.close(); }
}
async function waitForGuestLoginReady(page, timeout = 12_000) {
  await page.waitForFunction(() => {
    const link = document.querySelector('header .nx-gallery-account a[href="/login"]');
    if (!link || link.closest("[inert]") || link.matches(":disabled") || link.getAttribute("aria-disabled") === "true") return false;
    const style = getComputedStyle(link), rect = link.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility === "visible" && style.opacity !== "0" && style.pointerEvents !== "none";
  }, null, { timeout });
  return { at: new Date().toISOString(), ...await page.locator('header .nx-gallery-account a[href="/login"]').evaluate(link => ({
    label: link.getAttribute("aria-label") ?? link.textContent.trim(), href: link.getAttribute("href"), disabled: link.matches(":disabled"), pointerEvents: getComputedStyle(link).pointerEvents,
  })) };
}
async function geometry(page) {
  return page.evaluate(() => {
    const visible = (element) => element.getClientRects().length && getComputedStyle(element).visibility === "visible" && getComputedStyle(element).display !== "none";
    const controls = [...document.querySelectorAll("header a[href], header button")].filter(visible).map((element) => {
      const rect = element.getBoundingClientRect();
      const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
      const hit = document.elementFromPoint(x, y);
      const style = getComputedStyle(element);
      return { label: element.getAttribute("aria-label") ?? element.textContent.trim(), href: element.getAttribute("href"), rect: rect.toJSON(), centerHitOwnControl: !!hit && element.contains(hit), centerHitLabel: hit?.closest("a,button")?.getAttribute("aria-label") ?? hit?.closest("a,button")?.textContent.trim(),
        disabled: element.matches(":disabled"), ariaDisabled: element.getAttribute("aria-disabled"), inert: !!element.closest("[inert]"), visibility: style.visibility, display: style.display, opacity: style.opacity, pointerEvents: style.pointerEvents,
        centerHitElement: hit ? { tag: hit.tagName, id: hit.id, className: hit.getAttribute("class"), role: hit.getAttribute("role"), label: hit.getAttribute("aria-label"), text: hit.textContent?.trim().slice(0, 100) } : null };
    });
    return { viewportWidth: innerWidth, documentWidth: document.documentElement.scrollWidth, bodyFont: getComputedStyle(document.body).fontSize, compact: document.querySelector("[data-compact-navigation]")?.getAttribute("data-compact-navigation") === "true", controls };
  });
}
async function ownCenterHit(locator) {
  await locator.scrollIntoViewIfNeeded();
  return locator.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return { label: element.getAttribute("aria-label") ?? element.textContent.trim(), rect: rect.toJSON(), centerHitOwnControl: !!hit && element.contains(hit) };
  });
}
async function footerGeometry(page) {
  await page.locator('nav[aria-label="Footer navigation"]').scrollIntoViewIfNeeded();
  return page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Footer navigation"]');
    const headings = [...nav.querySelectorAll(":scope > div > p")].map((element) => {
      const range = document.createRange(); range.selectNodeContents(element);
      return { text: element.textContent.trim(), lines: [...range.getClientRects()].map((rect) => rect.toJSON()) };
    });
    const collisions = [];
    for (let a = 0; a < headings.length; a += 1) for (let b = a + 1; b < headings.length; b += 1) {
      for (const left of headings[a].lines) for (const right of headings[b].lines) {
        const width = Math.min(left.right, right.right) - Math.max(left.left, right.left);
        const height = Math.min(left.bottom, right.bottom) - Math.max(left.top, right.top);
        if (width > 1 && height > 1) collisions.push({ a: headings[a].text, b: headings[b].text, width, height });
      }
    }
    return { columns: getComputedStyle(nav).gridTemplateColumns, headings, collisions };
  });
}

async function releaseCheck(stage) {
  const client=await request.newContext(apiRequestOptions({baseURL,timeout:20000}));
  const row={stage,at:new Date().toISOString()};
  try {
    const response=await client.get("/api/release",{headers:{"Cache-Control":"no-cache"},maxRedirects:0});
    row.status=response.status();row.url=response.url();
    assert.equal(row.status,200);assert.equal(row.url,baseURL+"/api/release");
    row.data=(await response.json()).data;
    row.passed=row.data?.commitSha===expectedSha && row.data?.branch===expectedBranch && row.data?.environment==="production" && row.data?.service==="naksharix";
    assert(row.passed,"Exact production release required before/after native navigation acceptance");
  } catch(error) {row.error=String(error);throw error;}
  finally {report.releaseChecks.push(row);await save();await client.dispose();}
}
await releaseCheck("before");
try {
if (phase !== "zoom") for (const [engine, type] of [["chromium", chromium], ["firefox", firefox]]) {
  const browser = await type.launch(browserLaunchOptions(engine, { headless: true }));
  report.browserVersions[engine] = browser.version();
  try {
    for (const locale of locales) {
      await record(`${engine}/${locale}/mobile-modal-and-nested-language`, () => drawerCase(browser, locale));
      await record(`${engine}/${locale}/language-keyboard-selection`, () => languageCase(browser, locale));
    }
  } finally { await browser.close(); }
}

if (phase !== "keyboard") {
const zoomBrowser = await firefox.launch(browserLaunchOptions('firefox', {
  headless: true,
  args: ["--marionette", "--remote-allow-system-access"],
  firefoxUserPrefs: { "marionette.port": marionettePort, "browser.zoom.full": false },
}));
report.browserVersions.firefox = zoomBrowser.version();
let nativeZoom;
try {
  // Marionette's session requires an open tab before connecting.
  await zoomBrowser.newPage();
  nativeZoom = await connectNativeFirefoxZoom(marionettePort);
  for (const locale of locales) {
    const context = await newContext(zoomBrowser, locale, { width: 1440, height: 900 });
    try {
      const page = await context.newPage();
      for (const route of ["/", "/reports", "/login"]) {
        await record(`firefox/${locale}/${route === "/" ? "home" : route.slice(1)}/native-200-percent-text`, async () => {
          await ready(page, route);
          await nativeZoom.setTextZoom(1);
          await delayFrame(page);
          await page.waitForFunction(() => !document.querySelector('[data-compact-navigation="true"]'));
          await page.mouse.move(2, 850);
          const guestReadiness = await waitForGuestLoginReady(page);
          report.readinessEvents.push({ locale, route, ...guestReadiness });
          const baseline = await geometry(page);
          check(baseline.viewportWidth === 1440, "Baseline viewport was not 1440 CSS pixels");
          check(!baseline.compact, "Approved 100% desktop navigation collapsed unexpectedly");
          check(baseline.controls.every((item) => item.centerHitOwnControl), `100% control collision: ${JSON.stringify(baseline.controls.filter((item) => !item.centerHitOwnControl))}`);
          const baselineFooter = await footerGeometry(page);
          check(baselineFooter.columns.split(/\s+/).length === 5, `Approved 100% footer columns changed: ${baselineFooter.columns}`);
          check(baselineFooter.collisions.length === 0, "100% footer headings overlap");
          await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
          let normalDrawer;
          if (locale === "en" && route === "/") {
            await page.setViewportSize({ width: 1279, height: 900 });
            await page.getByRole("button", { name: "Open navigation menu", exact: true }).click();
            normalDrawer = await page.locator("#naksharix-mobile-sidebar").evaluate((element) => element.getBoundingClientRect().toJSON());
            check(Math.abs(normalDrawer.width - 380) < 1, `100% drawer cap changed: ${normalDrawer.width}`);
            await page.keyboard.press("Escape");
            await page.waitForSelector("dialog[open]", { state: "detached" });
            await page.setViewportSize({ width: 1440, height: 900 });
            await delayFrame(page);
          }
          const zoomEvidence = await nativeZoom.setTextZoom(2);
          await page.waitForFunction((font) => parseFloat(getComputedStyle(document.body).fontSize) >= font * 1.99, parseFloat(baseline.bodyFont));
          await page.waitForFunction(() => !!document.querySelector('[data-compact-navigation="true"]'));
          await delayFrame(page);
          const enlarged = await geometry(page);
          check(enlarged.viewportWidth === 1440, "Text resize changed the CSS viewport");
          check(parseFloat(enlarged.bodyFont) >= parseFloat(baseline.bodyFont) * 1.99, "Native text size did not double");
          check(enlarged.controls.every((item) => item.centerHitOwnControl), `200% visible control collision: ${JSON.stringify(enlarged.controls)}`);
          check(enlarged.documentWidth <= 1441, "Text resizing introduced horizontal page overflow");
          const stem = `firefox-${locale}-${route === "/" ? "home" : route.slice(1)}-text-200`;
          await page.screenshot({ path: path.join(output, `${stem}-header.png`) });
          await page.getByRole("button", { name: "Open navigation menu", exact: true }).click();
          const dialog = page.getByRole("dialog", { name: "Navigation menu", exact: true });
          await dialog.waitFor({ state: "visible" });
          const enlargedDrawer = await dialog.locator("aside").evaluate((element) => {
            const wordmark = element.querySelector('a[aria-label="Naksharix home"] > span:last-child > span:first-child');
            const range = document.createRange(); range.selectNodeContents(wordmark);
            return { rect: element.getBoundingClientRect().toJSON(), wordmarkLines: [...range.getClientRects()].map((rect) => rect.toJSON()) };
          });
          check(Math.abs(enlargedDrawer.rect.width - 760) < 1, `Native200% drawer cap did not scale: ${enlargedDrawer.rect.width}`);
          check(enlargedDrawer.wordmarkLines.length === 1, "Enlarged drawer wordmark split across lines");
          const drawerTargets = [];
          for (const href of ["/reports", "/shop", "/consultation", "/search", "/saved-reports", "/cart"]) drawerTargets.push(await ownCenterHit(dialog.locator(`a[href="${href}"]`).first()));
          for (const name of ["Language", "Toggle dark and light mode", "Close navigation menu"]) drawerTargets.push(await ownCenterHit(dialog.getByRole("button", { name, exact: true })));
          check(drawerTargets.every((item) => item.centerHitOwnControl), `Enlarged drawer control collision: ${JSON.stringify(drawerTargets)}`);
          await page.screenshot({ path: path.join(output, `${stem}-drawer.png`) });
          await page.keyboard.press("Escape");
          await dialog.waitFor({ state: "detached" });
          const footer = await footerGeometry(page);
          check(footer.headings.length === 5, "Footer heading inventory changed");
          check(footer.collisions.length === 0, `Enlarged footer heading collision: ${JSON.stringify(footer.collisions)}`);
          await page.screenshot({ path: path.join(output, `${stem}-footer.png`) });
          await nativeZoom.setTextZoom(1);
          await delayFrame(page);
          await page.waitForFunction(() => !document.querySelector('[data-compact-navigation="true"]'));
          return { mechanism: "Firefox native browser.textZoom=2; no CSS zoom/emulation", zoomEvidence, guestReadiness, baseline, baselineFooter, normalDrawer, enlarged, enlargedDrawer, drawerTargets, footer, restoredDesktop: true };
        });
      }
    } finally { await context.close(); }
  }
} finally {
  nativeZoom?.close();
  await zoomBrowser.close();
}
}
} catch(error) {report.fatalError=String(error);process.exitCode=1;}
finally {try {await releaseCheck("after");} catch(error) {report.finalReleaseError=String(error);process.exitCode=1;}}
report.completedAt = new Date().toISOString();
report.expectedCases=phase==="all"?21:phase==="keyboard"?12:9;
report.passed = report.cases.length===report.expectedCases && report.cases.every((entry) => entry.passed) && report.pageErrors.length===0 && report.releaseChecks.length===2 && report.releaseChecks.every(row=>row.passed) && !report.fatalError && !report.finalReleaseError;
await save();
console.log(JSON.stringify({ passed: report.passed, cases: report.cases.length, failed: report.cases.filter((entry) => !entry.passed).length, assertions, evidence: path.join(output, "navigation-accessibility-results.json") }));
if (!report.passed) process.exitCode = 1;
