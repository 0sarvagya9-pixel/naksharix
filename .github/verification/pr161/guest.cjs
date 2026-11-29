/* Bounded, guest-only production acceptance. Nothing runs without explicit GO. */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { toolsRoot, hostedOutputPath, browserLaunchOptions, apiRequestOptions, describeTransport } = require('./transport/direct-tls.cjs');
const { chromium, firefox, request } = require(path.join(toolsRoot, 'playwright'));
const { expect } = require(path.join(toolsRoot, '@playwright/test'));
const axePath = path.join(toolsRoot, 'axe-core', 'axe.min.js');
for (const name of ['playwright','playwright-core','@playwright/test']) assert.equal(require(path.join(toolsRoot,name,'package.json')).version,'1.54.1','Pinned browser tools must agree');
const BASE = 'https://www.naksharix.com';
const EXPECTED_SHA = process.env.EXPECTED_SHA || '';
const EXPECTED_BRANCH = process.env.EXPECTED_BRANCH || 'complete-production-polish';
const OUT = hostedOutputPath('guest', process.env.LIVE_OUTPUT_DIR);
const publicRoutes = [
  '/', '/reports/premium-kundli', '/reports/baby-name-report', '/reports/numerology-lo-shu-report',
  '/free-calculators/name-number-calculator', '/free-calculators/guna-milan-calculator', '/free-calculators',
  '/learn', '/horoscope', '/daily-horoscope', '/privacy-policy', '/blog', '/blog/category/horoscope',
  '/pricing', '/login', '/signup', '/cart'
];
const evidence = {
  scope: 'Bounded public guest UI validation; no account/order/payment creation or server consent changes',
  baseURL: BASE, expectedSha: EXPECTED_SHA, expectedBranch: EXPECTED_BRANCH,
  transport: describeTransport(),
  startedAt: null, endedAt: null, releaseChecks: [], cases: [], blockedRequests: [], blockedWebSockets: [], readinessEvents: [],
  serviceWorkers: 'blocked so all HTTP traffic remains interceptable',
  limitations: [
    'Selected contrast and landmark rules, not complete WCAG certification; axe incomplete records are retained.',
    'Public GET/HEAD behavior only. Paid/provider/account mutations and private authenticated workflows are excluded.',
    'Language checks verify UI operation/rendering, not independent language/content approval.',
    'Chromium and Firefox live coverage; WebKit is covered by CI rather than this bounded live pass.'
  ]
};
const browsers = {};
let consecutiveFailures = 0;

function save() { fs.writeFileSync(path.join(OUT, 'live-results.json'), JSON.stringify(evidence, null, 2)); }
function safeURL(value) {
  try {
    const u = new URL(value), qs = new URLSearchParams();
    for (const name of ['q', 'role']) if (u.searchParams.has(name)) qs.set(name, u.searchParams.get(name));
    return u.origin + u.pathname + (qs.size ? '?' + qs : '');
  } catch { return String(value).slice(0, 200); }
}
async function releaseCheck(stage) {
  const client = await request.newContext(apiRequestOptions({ baseURL: BASE, timeout: 20_000 }));
  const row = { stage, at: new Date().toISOString() };
  try {
    const response = await client.get('/api/release?acceptance=' + encodeURIComponent(stage + '-' + Date.now()), {
      headers: { 'Cache-Control': 'no-cache' }, maxRedirects: 0
    });
    row.status = response.status(); row.url = safeURL(response.url());
    assert.equal(response.status(), 200, 'Release endpoint must return directly from the canonical origin');
    assert.equal(new URL(response.url()).origin, BASE);
    assert.equal(new URL(response.url()).pathname, '/api/release');
    row.payload = await response.json();
    row.matches = row.payload?.data?.commitSha === EXPECTED_SHA
      && row.payload?.data?.environment === 'production'
      && row.payload?.data?.branch === EXPECTED_BRANCH
      && row.payload?.data?.service === 'naksharix';
    assert.equal(row.matches, true, 'Production release SHA must match before/after UI acceptance');
  } catch (error) { row.error = String(error); throw error; }
  finally { evidence.releaseChecks.push(row); save(); await client.dispose(); }
}
async function settled(page) {
  await page.evaluate(async () => {
    await Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 10_000))]);
    if (document.fonts.status !== 'loaded') throw new Error('Fonts did not settle within the bounded live check');
  });
  await page.waitForFunction(() => !document.getAnimations().some(animation =>
    animation.playState === 'running' && animation.effect?.getComputedTiming().iterations !== Infinity
  ), null, { timeout: 12_000 });
  // Finished animation clocks can precede WebKit's final painted colors.
  await page.evaluate(() => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));
}
async function waitForGuestAppReady(page, timeout = 12_000) {
  await page.waitForFunction(() => document.querySelector('[data-nav-parent="horoscope"]')?.getAttribute('data-menu-ready') === 'true', null, { timeout });
  return { at: new Date().toISOString(), marker: 'data-menu-ready=true', documentLanguage: await page.locator('html').getAttribute('lang') };
}
async function goto(page, route, theme) {
  const response = await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(response?.status(), 200, route + ' HTTP status');
  await expect(page.locator('h1').first()).toBeVisible({ timeout: 15_000 });
  await page.waitForFunction(theme => document.documentElement.classList.contains('dark') === (theme === 'dark'), theme);
  evidence.readinessEvents.push({ route, theme, ...await waitForGuestAppReady(page) });
  if (await page.locator('[data-auth-frame] form fieldset').count()) {
    const form = page.locator('[data-auth-frame] form');
    await expect(form).toHaveAttribute('aria-busy', 'false');
    await expect(form.locator('fieldset')).not.toHaveAttribute('disabled');
    await expect(form.locator('button[type="submit"]')).toBeEnabled();
  }
  await settled(page);
  return { status: response.status(), finalURL: safeURL(page.url()) };
}
async function axeAudit(page, include) {
  await settled(page);
  await page.addScriptTag({ path: axePath });
  return page.evaluate(async include => {
    const result = await axe.run(include ? document.querySelector(include) : document, {
      runOnly: { type: 'rule', values: ['color-contrast', 'landmark-main-is-top-level', 'landmark-no-duplicate-main', 'landmark-unique'] }
    });
    const compact = issue => ({ id: issue.id, impact: issue.impact, nodes: issue.nodes.map(node => ({
      target: node.target, html: node.html, failureSummary: node.failureSummary,
      checks: node.any.map(check => check.data)
    })) });
    return {
      violations: result.violations.map(compact), incomplete: result.incomplete.map(compact),
      passRules: result.passes.map(issue => issue.id),
      contrastSamples: (result.passes.find(issue => issue.id === 'color-contrast')?.nodes || []).map(node => ({
        target: node.target, html: node.html, checks: node.any.map(check => check.data)
      }))
    };
  }, include);
}
async function landmarks(page) {
  const data = await page.evaluate(() => ({
    mains: [...document.querySelectorAll('main,[role="main"]')].map(el => ({ tag: el.tagName, id: el.id })),
    h1: [...document.querySelectorAll('h1')].map(el => el.textContent),
    width: innerWidth, scrollWidth: document.documentElement.scrollWidth,
    theme: document.documentElement.className, fontStatus: document.fonts.status
  }));
  assert.deepEqual(data.mains, [{ tag: 'MAIN', id: 'main-content' }]);
  return data;
}
async function iconContrast(control) {
  return control.evaluate(el => {
    const rgb = value => value.match(/[\d.]+/g).map(Number);
    const lum = value => value.slice(0, 3).map(channel => channel / 255)
      .map(channel => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4)
      .reduce((total, channel, index) => total + channel * [.2126, .7152, .0722][index], 0);
    const ancestors = []; let node = el;
    while (node) { ancestors.unshift(node); node = node.parentElement; }
    let lower = [255, 255, 255], upper = [255, 255, 255];
    for (const node of ancestors) {
      const style = getComputedStyle(node), rgba = rgb(style.backgroundColor), alpha = rgba[3] ?? 1;
      lower = lower.map((v, i) => rgba[i] * alpha + v * (1 - alpha));
      upper = upper.map((v, i) => rgba[i] * alpha + v * (1 - alpha));
      if (style.backgroundImage !== 'none') { lower = [0, 0, 0]; upper = [255, 255, 255]; }
    }
    const foreground = getComputedStyle(el.querySelector('svg')).color;
    const a = lum(rgb(foreground)), low = lum(lower), high = lum(upper);
    return { foreground, lower, upper, conservativeRatio: a < low ? (low + .05) / (a + .05) : a > high ? (a + .05) / (high + .05) : 1 };
  });
}
async function workspacePrivacy(page) {
  return page.locator('[data-layout="workspace"] .nx-privacy-preferences > button').evaluate(button => {
    const rgb = value => value.match(/[\d.]+/g).map(Number);
    const lum = value => value.slice(0, 3).map(channel => channel / 255)
      .map(channel => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4)
      .reduce((total, channel, index) => total + channel * [.2126, .7152, .0722][index], 0);
    const shell = button.closest('[data-layout="workspace"]'), style = getComputedStyle(shell);
    const colors = style.backgroundImage.match(/rgba?\([^)]+\)/g);
    if (!colors?.length) throw new Error('Workspace background changed; gradient proof needs reassessment');
    const fg = getComputedStyle(button).color, foreground = lum(rgb(fg));
    // Bound any backdrop under the explicit cream stops, rather than assuming an opaque page color.
    const ratios = colors.flatMap(value => {
      const color = rgb(value), alpha = color[3] ?? 1;
      return [0, 255].map(backdrop => {
        const back = lum(color.slice(0, 3).map(channel => channel * alpha + backdrop * (1 - alpha)));
        return (Math.max(foreground, back) + .05) / (Math.min(foreground, back) + .05);
      });
    });
    return { foreground: fg, gradient: style.backgroundImage, ratios, minimum: Math.min(...ratios) };
  });
}
async function runCase(id, options, task) {
  if (consecutiveFailures >= 3) throw new Error('Stopped after three consecutive failing scenarios; inspect evidence before additional production load');
  const row = { id, ...options, startedAt: new Date().toISOString(), pageErrors: [], pageErrorDetails: [], hydrationErrors: [], consoleErrors: [], consoleErrorDetails: [], failedRequests: [], apiResponses: [] };
  const context = await browsers[options.engine || 'chromium'].newContext({
    viewport: { width: options.width || 1440, height: options.height || 1000 }, serviceWorkers: 'block'
  });
  context.setDefaultTimeout(12_000);
  await context.addCookies([{ name: 'naksharix-language', value: options.locale || 'en', url: BASE }]);
  await context.addInitScript(({ theme, origin }) => {
    if (location.origin !== origin) return;
    localStorage.setItem('naksharix-theme', theme);
  }, { theme: options.theme || 'light', origin: BASE });
  await context.route('**/*', async route => {
    const req = route.request(), method = req.method();
    if (!['GET', 'HEAD'].includes(method)) {
      evidence.blockedRequests.push({ case: id, method, url: safeURL(req.url()), resourceType: req.resourceType(), at: new Date().toISOString() });
      return route.abort('blockedbyclient');
    }
    if (req.isNavigationRequest() && !req.frame().parentFrame() && new URL(req.url()).origin !== BASE) {
      evidence.blockedRequests.push({ case: id, method, url: safeURL(req.url()), reason: 'external top-level navigation' });
      return route.abort('blockedbyclient');
    }
    return route.continue();
  });
  await context.routeWebSocket(/.*/, async ws => {
    evidence.blockedWebSockets.push({ case: id, url: safeURL(ws.url()), at: new Date().toISOString() });
    await ws.close({ code: 1008, reason: 'Read-only browser acceptance' });
  });
  const page = await context.newPage();
  page.on('pageerror', error => {
    row.pageErrors.push(error.message);
    row.pageErrorDetails.push({ at: new Date().toISOString(), url: page.url(), message: error.message, stack: error.stack ?? null });
  });
  page.on('console', message => {
    if (message.type() === 'error') {
      row.consoleErrorDetails.push({ at: new Date().toISOString(), url: page.url(), message: message.text(), location: message.location() });
      if (row.consoleErrors.length < 40) row.consoleErrors.push(message.text().slice(0, 800));
      if (/hydrat|#418|did not match/i.test(message.text())) row.hydrationErrors.push(message.text());
    }
  });
  page.on('requestfailed', req => { if (row.failedRequests.length < 80) row.failedRequests.push({ method: req.method(), url: safeURL(req.url()), error: req.failure()?.errorText }); });
  page.on('response', response => {
    if (new URL(response.url()).pathname.startsWith('/api/') && row.apiResponses.length < 80) row.apiResponses.push({ method: response.request().method(), url: safeURL(response.url()), status: response.status() });
  });
  try {
    row.result = await task(page, row, context);
    assert.deepEqual(row.hydrationErrors, [], 'No hydration errors');
    assert.deepEqual(row.pageErrors, [], 'No uncaught page errors');
    row.status = 'passed'; consecutiveFailures = 0;
  } catch (error) {
    row.status = 'failed'; row.error = String(error); consecutiveFailures += 1;
    try {
      row.failureDOM = await page.evaluate(() => ({
        url: location.origin + location.pathname, theme: document.documentElement.className,
        h1: [...document.querySelectorAll('h1')].map(el => el.textContent),
        mainCount: document.querySelectorAll('main,[role="main"]').length,
        width: innerWidth, scrollWidth: document.documentElement.scrollWidth,
        active: document.activeElement?.outerHTML
      }));
      row.axeAtFailure = await axeAudit(page);
    } catch (diagnosticError) { row.diagnosticError = String(diagnosticError); }
    try { await page.screenshot({ path: path.join(OUT, id + '-failure.png'), fullPage: true }); } catch {}
  } finally {
    row.endedAt = new Date().toISOString(); evidence.cases.push(row); save();
    console.log(JSON.stringify({ id, status: row.status, error: row.error, blockedWrites: evidence.blockedRequests.filter(x => x.case === id).length }));
    await context.close();
  }
}
async function publicMatrix() {
  for (const engine of ['chromium', 'firefox']) {
    const routes = engine === 'chromium' ? publicRoutes : ['/reports/premium-kundli', '/signup'];
    for (const theme of ['light', 'dark']) for (const route of routes) {
      const id = engine + '-' + theme + '-page-' + (route.slice(1).replaceAll('/', '-') || 'home');
      await runCase(id, { engine, theme, route }, async page => {
        const result = await goto(page, route, theme); result.layout = await landmarks(page);
        result.axe = await axeAudit(page);
        assert.deepEqual(result.axe.violations, []);
        if (['/login', '/signup'].includes(route)) {
          result.privacy = await workspacePrivacy(page); assert(result.privacy.minimum >= 4.5);
        }
        if (theme === 'dark' && ['/reports/premium-kundli', '/signup'].includes(route)) {
          result.icons = [];
          for (const selector of ['.nx-header-desktop-actions button[aria-label="Toggle dark and light mode"]', '.nx-header-cart']) {
            const control = page.locator(selector); await expect(control).toBeVisible();
            for (const state of ['rest', 'hover', 'focus']) {
              await page.mouse.move(0, 0);
              if (state === 'hover') { await control.hover(); assert(await control.evaluate(el => el.matches(':hover'))); }
              if (state === 'focus') {
                await page.keyboard.press('Tab'); await control.focus();
                await expect(control).toBeFocused(); assert(await control.evaluate(el => el.matches(':focus-visible')));
              }
              await settled(page); const measured = await iconContrast(control);
              const interaction = await control.evaluate(el => ({ hovered: el.matches(':hover'), focused: el === document.activeElement, focusVisible: el.matches(':focus-visible') }));
              result.icons.push({ selector, state, ...interaction, ...measured }); assert(measured.conservativeRatio >= 3);
              await control.evaluate(el => el.blur());
            }
          }
        }
        if (engine === 'chromium' && ['/reports/premium-kundli', '/signup', '/'].includes(route)) await page.screenshot({ path: path.join(OUT, id + '.png'), fullPage: route !== '/' });
        return result;
      });
    }
  }
}
async function mobileAndKeyboard() {
  for (const theme of ['light', 'dark']) for (const [route, locale, width] of [['/', 'en', 320], ['/reports/premium-kundli', 'hi', 390]]) {
    const id = 'chromium-' + theme + '-mobile-' + width;
    await runCase(id, { engine: 'chromium', theme, route, locale, width, height: 844 }, async page => {
      const result = await goto(page, route, theme); result.layout = await landmarks(page);
      assert(result.layout.scrollWidth <= width + 1, 'No horizontal page overflow');
      result.axe = await axeAudit(page); assert.deepEqual(result.axe.violations, []);
      const opener = page.getByRole('button', { name: 'Open navigation menu', exact: true });
      await opener.click(); const dialog = page.getByRole('dialog', { name: 'Navigation menu', exact: true });
      await expect(dialog).toBeVisible(); await settled(page);
      result.drawer = await dialog.evaluate(el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, innerWidth, innerHeight }; });
      assert(Math.abs(result.drawer.x) <= 2 && Math.abs(result.drawer.y) <= 2);
      assert(Math.abs(result.drawer.width - result.drawer.innerWidth) <= 2 && Math.abs(result.drawer.height - result.drawer.innerHeight) <= 2);
      const language = dialog.getByRole('button', { name: 'Language', exact: true });
      await language.click(); await expect(dialog.getByRole('listbox', { name: 'Language options' })).toBeVisible();
      await page.keyboard.press('Escape'); await expect(dialog).toBeVisible(); await expect(language).toBeFocused();
      for (let i = 0; i < 18; i++) { await page.keyboard.press('Tab'); assert(await dialog.evaluate(el => el.contains(document.activeElement))); }
      result.drawerAxe = await axeAudit(page, 'dialog[open]'); assert.deepEqual(result.drawerAxe.violations, []);
      await page.screenshot({ path: path.join(OUT, id + '-drawer.png') });
      await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); await expect(opener).toBeFocused();
      return result;
    });
  }
  for (const engine of ['chromium', 'firefox']) for (const theme of ['light', 'dark']) {
    await runCase(engine + '-' + theme + '-keyboard-language', { engine, theme, route: '/reports/premium-kundli' }, async page => {
      await goto(page, '/reports/premium-kundli', theme);
      const skip = page.locator('a[href="#main-content"]'); await page.keyboard.press('Tab'); await expect(skip).toBeFocused();
      await page.keyboard.press('Enter'); await expect(page.locator('#main-content')).toBeFocused();
      const language = page.getByRole('button', { name: 'Language', exact: true });
      await language.focus(); await page.keyboard.press('ArrowDown');
      const options = page.getByRole('listbox', { name: 'Language options' }); await expect(options).toBeVisible();
      await expect(options.getByRole('option')).toHaveCount(3);
      await expect(options.getByRole('option').nth(0)).toBeFocused();
      await page.keyboard.press('ArrowDown'); await expect(options.getByRole('option').nth(1)).toBeFocused();
      const openAxe = await axeAudit(page); assert.deepEqual(openAxe.violations, []);
      await page.keyboard.press('Enter'); await expect(options).toHaveCount(0); await expect(language).toHaveText('HI'); await expect(language).toBeFocused();
      await expect(page.locator('h1')).toContainText('कुंडली');
      await language.press('ArrowDown'); await page.keyboard.press('End'); await page.keyboard.press('Enter');
      await expect(language).toHaveText('HIN'); await expect(language).toBeFocused();
      return { openAxe, finalLanguage: await language.textContent(), layout: await landmarks(page) };
    });
  }
}
async function navigationCases() {
  for (const engine of ['chromium', 'firefox']) {
    await runCase(engine + '-horoscope-hover-keyboard', { engine, theme: 'dark', route: '/consultation' }, async page => {
      await goto(page, '/consultation', 'dark');
      const nav = page.getByRole('navigation', { name: 'Primary navigation' });
      const trigger = nav.getByRole('link', { name: 'Horoscope', exact: true });
      const popup = nav.getByRole('region', { name: 'Horoscope options' });
      await page.mouse.move(2, 850); await trigger.hover(); await expect(popup).toBeVisible(); await expect(trigger).toHaveAttribute('aria-expanded', 'true');
      await page.waitForTimeout(500); await expect(trigger).toHaveAttribute('aria-expanded', 'true');
      await trigger.focus(); await page.keyboard.press('Escape'); await expect(popup).toBeHidden(); await expect(trigger).toBeFocused();
      const box = await trigger.boundingBox(); await page.mouse.move(box.x + box.width / 2 + 1, box.y + box.height / 2); await expect(popup).toBeHidden();
      await page.keyboard.press('ArrowDown'); await expect(popup.getByRole('link', { name: 'Daily Horoscope', exact: true })).toBeFocused();
      const axe = await axeAudit(page); assert.deepEqual(axe.violations, []);
      const bounds = await popup.boundingBox(); assert(bounds.x >= 0 && bounds.x + bounds.width <= 1441);
      const weekly = popup.getByRole('link', { name: 'Weekly Horoscope', exact: true });
      await weekly.hover(); await expect(popup).toBeVisible(); await weekly.click(); await expect(page).toHaveURL(/\/weekly-horoscope(?:\?|$)/);
      return { axe, bounds, destination: safeURL(page.url()), layout: await landmarks(page) };
    });
    await runCase(engine + '-wide-more-menu', { engine, theme: 'light', route: '/', width: 1740 }, async page => {
      await goto(page, '/', 'light'); const nav = page.getByRole('navigation', { name: 'Primary navigation' });
      const trigger = nav.getByRole('button', { name: 'More', exact: true }); await trigger.hover();
      const popup = nav.getByRole('region', { name: 'More site sections' }); await expect(popup).toBeVisible();
      await expect(popup.getByRole('link', { name: 'Free Calculators', exact: true })).toHaveAttribute('href', '/free-calculators');
      const bounds = await popup.boundingBox(); assert(bounds.x >= 0 && bounds.x + bounds.width <= 1741);
      const axe = await axeAudit(page); assert.deepEqual(axe.violations, []);
      await trigger.focus(); await page.keyboard.press('Escape'); await expect(popup).toBeHidden();
      return { bounds, axe };
    });
    await runCase(engine + '-workspace-privacy', { engine, theme: 'dark', route: '/signup?role=professional' }, async page => {
      await goto(page, '/signup?role=professional', 'dark'); await expect(page.locator('#professionalRole')).toBeVisible();
      const trigger = page.getByRole('button', { name: 'Analytics privacy preferences', exact: true });
      const contrast = await workspacePrivacy(page); assert(contrast.minimum >= 4.5);
      await trigger.click(); const panel = page.locator('.nx-privacy-panel'); await expect(panel).toBeVisible();
      const axe = await axeAudit(page); assert.deepEqual(axe.violations, []);
      await page.screenshot({ path: path.join(OUT, engine + '-workspace-privacy.png') });
      await trigger.click(); await expect(panel).toHaveCount(0);
      return { contrast, axe, consentButtonsClicked: false, layout: await landmarks(page) };
    });
  }
}
async function searchAndAnnual() {
  for (const engine of ['chromium', 'firefox']) {
    for (const locale of ['en', 'hi', 'hinglish']) {
      await runCase(engine + '-search-' + locale, { engine, theme: 'light', locale, route: '/search?q=kundli' }, async page => {
        await goto(page, '/search?q=kundli', 'light');
        const form = page.getByRole('search'), input = form.getByRole('searchbox'), results = page.locator('[data-search-results]');
        await expect(input).toHaveValue('kundli'); await expect(results.locator('a[href="/kundli"]')).toBeVisible();
        await expect(results.locator('a[href="/reports/premium-kundli"]')).toBeVisible();
        // A static unrelated tool is a stable negative control even if live
        // merchant product descriptions/tags have changed since the fixture.
        await expect(results.locator('a[href="/panchang"]')).toHaveCount(0);
        const initialLinks = await results.locator('a').evaluateAll(links => links.map(link => link.getAttribute('href')));
        await input.fill('rudraksha'); await input.press('Enter'); await expect(page).toHaveURL(/\/search\?q=rudraksha$/);
        await expect(results.locator('a[href="/shop"]')).toBeVisible(); await expect(results.locator('a[href="/kundli"]')).toHaveCount(0);
        const shopLinks = await results.locator('a').evaluateAll(links => links.map(link => link.getAttribute('href')));
        await input.fill('zzzz-no-match-9274'); await form.getByRole('button').click(); await expect(page).toHaveURL(/q=zzzz-no-match-9274/);
        await expect(results.locator('a')).toHaveCount(0);
        const emptyCopy = locale === 'hi' ? 'कोई परिणाम नहीं मिला।' : locale === 'hinglish' ? 'Koi result nahi mila.' : 'No matching results.';
        await expect(page.getByText(emptyCopy, { exact: false })).toBeVisible();
        await input.fill(''); await input.press('Enter'); await expect(results.locator('a')).toHaveCount(6);
        return { initialLinks, shopLinks, emptyCopy, popularCount: await results.locator('a').count(), layout: await landmarks(page) };
      });
    }
    for (const [route, october] of [['/yearly-horoscope-2027', 'October 2027'], ['/hi/yearly-horoscope-2027', 'अक्टूबर 2027']]) {
      await runCase(engine + '-annual-' + (route.startsWith('/hi/') ? 'hi' : 'en'), { engine, theme: 'light', route }, async page => {
        const response = await page.request.get(BASE + route, { timeout: 25_000, maxRedirects: 0 });
        assert.equal(response.status(), 200); assert.equal(response.url(), BASE + route);
        const html = await response.text();
        const serverLabels = [...html.matchAll(/<time\b[^>]*dateTime="2027-\d{2}-01"[^>]*>([^<]+)<\/time>/gi)].map(match => match[1]);
        assert.equal(serverLabels.length, 12); await goto(page, route, 'light');
        await expect(page.locator('time').filter({ hasText: october })).toBeVisible(); await expect(page.locator('time')).toHaveText(serverLabels);
        await page.locator('#annual-rashi').selectOption('Pisces');
        await expect(page.locator('main [role="status"]')).toContainText(route.startsWith('/hi/') ? 'मीन' : 'Pisces');
        await expect(page.locator('time')).toHaveText(serverLabels);
        return { serverLabels, htmlSha256: crypto.createHash('sha256').update(html).digest('hex'), clientLabels: await page.locator('time').allTextContents(), layout: await landmarks(page) };
      });
    }
  }
  await runCase('chromium-retired-onboarding-redirect', { engine: 'chromium', theme: 'light', route: '/astrologer/onboarding' }, async page => {
    await goto(page, '/astrologer/onboarding', 'light');
    const final = new URL(page.url()); assert.equal(final.pathname, '/signup'); assert.equal(final.searchParams.get('role'), 'professional');
    assert.equal(final.searchParams.get('redirectTo'), '/astrologer/profile'); await expect(page.locator('#professionalRole')).toBeVisible();
    return { destination: safeURL(page.url()), redirectTo: final.searchParams.get('redirectTo'), layout: await landmarks(page) };
  });
}
async function main() {
  if (process.env.LIVE_GO !== '1' || !/^[a-f0-9]{40}$/.test(EXPECTED_SHA)) throw new Error('Await release coordinator GO and full EXPECTED_SHA; no production request was made');
  evidence.startedAt = new Date().toISOString(); fs.mkdirSync(OUT, { recursive: true }); save();
  let preflightPassed = false;
  try {
    await releaseCheck('before'); preflightPassed = true;
    browsers.chromium = await chromium.launch(browserLaunchOptions('chromium', { headless: true })); browsers.firefox = await firefox.launch(browserLaunchOptions('firefox', { headless: true }));
    await publicMatrix(); await mobileAndKeyboard(); await navigationCases(); await searchAndAnnual();
  } catch (error) { evidence.fatalError = String(error); process.exitCode = 1; }
  finally {
    for (const browser of Object.values(browsers)) await browser.close().catch(() => {});
    if (preflightPassed) try { await releaseCheck('after'); } catch (error) { evidence.finalReleaseError = String(error); process.exitCode = 1; }
    evidence.endedAt = new Date().toISOString();
    evidence.summary = {
      cases: evidence.cases.length, passed: evidence.cases.filter(x => x.status === 'passed').length,
      failed: evidence.cases.filter(x => x.status === 'failed').length,
      blockedRequests: evidence.blockedRequests.length, blockedWebSockets: evidence.blockedWebSockets.length,
      releaseUnchanged: evidence.releaseChecks.length === 2 && evidence.releaseChecks.every(x => x.matches)
    };
    evidence.summary.expectedCases = 63;
    if (evidence.summary.failed || evidence.summary.cases !== 63 || !evidence.summary.releaseUnchanged) process.exitCode = 1;
    save(); console.log(JSON.stringify(evidence.summary));
  }
}
main().catch(error => { console.error(String(error)); process.exitCode = 1; });
