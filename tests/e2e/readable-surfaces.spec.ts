import { writeFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

// Real rendered contrast and landmarks guard the shared cream/navy surface
// contract. Keep the general accessibility suite's independent WCAG audit.
const routes = [
  "/reports/premium-kundli",
  "/reports/baby-name-report",
  "/reports/numerology-lo-shu-report",
  "/free-calculators/name-number-calculator",
  "/free-calculators/guna-milan-calculator",
  "/free-calculators",
  "/learn",
  "/daily-horoscope",
  "/privacy-policy",
  "/search",
  "/cart",
  "/blog",
  "/blog/category/horoscope",
  "/pricing",
  "/login",
  "/signup"
];

const retainedHomeCopy = [
  ".nx-ed-journey > .nx-ed-container > .nx-ed-section-title > .nx-ed-eyebrow",
  'section[aria-label="Featured spiritual products"] > .nx-ed-container > .nx-ed-section-title > h2',
  'section[aria-label="Featured spiritual products"] > .nx-ed-container > .nx-ed-section-title > p',
  'section[aria-label="Featured Puja topics"] > .nx-ed-container > .nx-ed-section-title > h2',
  'section[aria-label="Featured Puja topics"] > .nx-ed-container > .nx-ed-section-title > p',
  ".nx-ed-end-inner > div > h2",
  ".nx-ed-end-inner > div > p"
];

async function settledSurfaces(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter((animation) =>
    animation.playState === "running" && animation.effect?.getComputedTiming().iterations !== Infinity
  ).length), { message: "Measure the settled theme after its finite animations" }).toBe(0);
  // WebKit can finish the animation clock before its computed colors reach
  // the painted final state. Cross two paint opportunities before auditing;
  // every contrast result is still checked once, without retries or omissions.
  await page.evaluate(() => new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
}

async function hydratedCredentials(page: Page) {
  // A fieldset is not a native enabled/disabled target in Playwright. Waiting
  // on toBeEnabled(fieldset) can pass while its controls are still disabled
  // before hydration, then audit their opacity transition as they activate.
  const form = page.locator("[data-auth-frame] form");
  await expect(form).toHaveAttribute("aria-busy", "false");
  await expect(form.locator("fieldset")).not.toHaveAttribute("disabled");
  await expect(form.locator('button[type="submit"]')).toBeEnabled();
}

async function checkWorkspacePrivacyContrast(page: Page) {
  // Axe deliberately leaves gradient backgrounds incomplete. Compare the
  // actual text with both rendered cream gradient stops instead.
  const contrast = await page.locator('[data-layout="workspace"] .nx-privacy-preferences > button').evaluate((button) => {
    const rgb = (value: string) => value.match(/[\d.]+/g)!.map(Number);
    const luminance = (value: number[]) => value.slice(0, 3).map(channel => channel / 255)
      .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
      .reduce((total, channel, index) => total + channel * [0.2126, 0.7152, 0.0722][index], 0);
    const shell = button.closest('[data-layout="workspace"]')!;
    const gradient = getComputedStyle(shell).backgroundImage;
    const stops = gradient.match(/rgba?\([^)]+\)/g);
    if (!stops?.length) throw new Error("The workspace gradient requires a new measured contrast check");
    const base = rgb(getComputedStyle(document.body).backgroundColor);
    const foreground = luminance(rgb(getComputedStyle(button).color));
    return stops.map(stop => {
      const color = rgb(stop), alpha = color[3] ?? 1;
      const background = luminance(base.map((channel, index) => color[index] * alpha + channel * (1 - alpha)));
      return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
    });
  });
  expect(Math.min(...contrast), "Privacy trigger against the actual workspace gradient stops").toBeGreaterThanOrEqual(4.5);
}

async function consultationTextContrast(copy: Locator) {
  return copy.evaluate((element) => {
    const rgb = (value: string) => value.match(/[\d.]+/g)!.map(Number);
    const luminance = (value: number[]) => value.slice(0, 3).map(channel => channel / 255)
      .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
      .reduce((total, channel, index) => total + channel * [0.2126, 0.7152, 0.0722][index], 0);
    const foreground = getComputedStyle(element);
    const foregroundColor = rgb(foreground.color);
    if ((foregroundColor[3] ?? 1) !== 1) {
      throw new Error("Consultation text needs an alpha-aware contrast check");
    }
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0 || foreground.visibility !== "visible") {
      throw new Error("Consultation copy must be rendered before measuring contrast");
    }
    let node: Element | null = element;
    let background: string | undefined;
    while (node) {
      const style = getComputedStyle(node), color = rgb(style.backgroundColor), alpha = color[3] ?? 1;
      if (style.backgroundImage !== "none" || (alpha !== 0 && alpha !== 1) || Number(style.opacity) !== 1) {
        throw new Error("Consultation copy needs a gradient/alpha-aware contrast check");
      }
      if (alpha === 1) { background = style.backgroundColor; break; }
      node = node.parentElement;
    }
    if (!background) throw new Error("No opaque consultation copy background found");
    const front = luminance(foregroundColor), back = luminance(rgb(background));
    return {
      text: element.textContent?.trim(), foreground: foreground.color, background,
      minimumRatio: 4.5,
      contrastRatio: (Math.max(front, back) + 0.05) / (Math.min(front, back) + 0.05)
    };
  });
}

for (const theme of ["light", "dark"] as const) {
  test(`${theme} consultation callouts remain readable with the Horoscope menu open`, async ({ page }) => {
    test.setTimeout(90_000);
    const pageErrors: string[] = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 1000 });
    const origin = new URL(test.info().project.use.baseURL as string || "http://127.0.0.1:3000").origin;
    await page.addInitScript(({ value, origin }) => {
      if (location.origin === origin) localStorage.setItem("naksharix-theme", value);
    }, { value: theme, origin });
    const response = await page.goto("/consultation", { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveClass(theme === "dark" ? /\bdark\b/ : /^(?!.*\bdark\b).*$/);
    const main = page.getByRole("main");
    await expect(main).toHaveCount(1);
    await expect(page.locator('[data-menu-ready="true"]').first()).toBeAttached();

    // These exact five nodes failed on production in both desktop engines.
    // Require the empty-booking state to exist; absent content must not pass.
    const copy = [
      main.getByText("Are you a practicing astrologer?", { exact: true }),
      main.getByText("Apply to join our practitioner network. Profiles are reviewed before public listing.", { exact: true }),
      main.getByText("No astrologers are approved for live booking at the moment.", { exact: true }),
      main.getByText("You can send a private written enquiry to our support team. This is not a confirmed appointment and does not guarantee an expert reply.", { exact: true }),
      main.getByRole("link", { name: "Contact support", exact: true })
    ];
    for (const node of copy) {
      await expect(node).toHaveCount(1);
      await node.scrollIntoViewIfNeeded();
      await expect(node).toBeVisible();
    }
    const nav = page.getByRole("navigation", { name: "Primary navigation" });
    const trigger = nav.getByRole("link", { name: "Horoscope", exact: true });
    await trigger.scrollIntoViewIfNeeded();
    await trigger.focus();
    await page.keyboard.press("ArrowDown");
    const menu = nav.getByRole("region", { name: "Horoscope options" });
    await expect(menu).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(menu.getByRole("link", { name: "Daily Horoscope", exact: true })).toBeFocused();
    await settledSurfaces(page);
    const measurements = [];
    for (const node of copy) {
      await expect(node).toBeVisible();
      measurements.push(await consultationTextContrast(node));
    }
    await expect(menu).toBeVisible();
    const contrastPath = test.info().outputPath(`${theme}-consultation-computed-contrast.json`);
    await writeFile(contrastPath, JSON.stringify(measurements, null, 2));
    await test.info().attach(`${theme}-consultation-computed-contrast.json`, {
      path: contrastPath, contentType: "application/json"
    });
    const audit = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    const axePath = test.info().outputPath(`${theme}-consultation-axe.json`);
    await writeFile(axePath, JSON.stringify({ violations: audit.violations, incomplete: audit.incomplete }, null, 2));
    await test.info().attach(`${theme}-consultation-axe.json`, {
      path: axePath, contentType: "application/json"
    });
    const screenshotPath = test.info().outputPath(`${theme}-consultation-menu-open.png`);
    await page.screenshot({ path: screenshotPath, fullPage: true });
    await test.info().attach(`${theme}-consultation-menu-open.png`, {
      path: screenshotPath, contentType: "image/png"
    });
    expect(measurements).toHaveLength(5);
    expect(measurements.filter(sample => sample.contrastRatio < sample.minimumRatio), `${theme} consultation text`).toEqual([]);
    expect(audit.violations, `${theme} consultation with the menu open`).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test(`${theme} retained homepage sections keep readable foregrounds`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.addInitScript((value) => localStorage.setItem("naksharix-theme", value), theme);
    const response = await page.goto("/", { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("html")).toHaveClass(theme === "dark" ? /\bdark\b/ : /^(?!.*\bdark\b).*$/);
    const measurements = [];
    for (const selector of retainedHomeCopy) {
      const copy = page.locator(selector);
      await expect(copy, selector).toHaveCount(1);
      await copy.scrollIntoViewIfNeeded();
      await expect(copy, selector).toBeVisible();
      await settledSurfaces(page);
      const sample = await copy.evaluate((element) => {
        const rgb = (value: string) => value.match(/[\d.]+/g)!.map(Number);
        const luminance = (value: number[]) => value.slice(0, 3).map(channel => channel / 255)
          .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
          .reduce((total, channel, index) => total + channel * [0.2126, 0.7152, 0.0722][index], 0);
        const foreground = getComputedStyle(element);
        let node: Element | null = element;
        let background: string | undefined;
        while (node) {
          const style = getComputedStyle(node), color = rgb(style.backgroundColor), alpha = color[3] ?? 1;
          if (style.backgroundImage !== "none" || (alpha !== 0 && alpha !== 1)) {
            throw new Error("Homepage copy needs a gradient/alpha-aware contrast check");
          }
          if (alpha === 1) { background = style.backgroundColor; break; }
          node = node.parentElement;
        }
        if (!background) throw new Error("No opaque homepage copy background found");
        const fontSize = Number.parseFloat(foreground.fontSize), fontWeight = Number.parseInt(foreground.fontWeight, 10);
        const largeText = fontSize >= 24 || (fontSize >= 18.6666666667 && fontWeight >= 700);
        const front = luminance(rgb(foreground.color)), back = luminance(rgb(background));
        return {
          text: element.textContent?.trim(), foreground: foreground.color, background,
          fontSize, fontWeight, minimumRatio: largeText ? 3 : 4.5,
          contrastRatio: (Math.max(front, back) + 0.05) / (Math.min(front, back) + 0.05)
        };
      });
      measurements.push({ selector, ...sample });
    }
    await test.info().attach(`${theme}-homepage-computed-contrast.json`, {
      body: JSON.stringify(measurements, null, 2), contentType: "application/json"
    });
    const audit = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    await test.info().attach(`${theme}-homepage-axe.json`, {
      body: JSON.stringify({ violations: audit.violations, incomplete: audit.incomplete }, null, 2), contentType: "application/json"
    });
    expect(measurements.filter(sample => sample.contrastRatio < sample.minimumRatio), `${theme} retained homepage text`).toEqual([]);
    expect(audit.violations, `${theme} complete homepage contrast`).toEqual([]);
  });

  test(`${theme} public content keeps one main and readable surfaces`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.addInitScript((value) => localStorage.setItem("naksharix-theme", value), theme);
    for (const route of routes) {
      const response = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(response?.status(), route).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      if (route === "/login" || route === "/signup") {
        await hydratedCredentials(page);
      }
      await expect(page.locator("html")).toHaveClass(theme === "dark" ? /\bdark\b/ : /^(?!.*\bdark\b).*$/);
      await expect(page.getByRole("main")).toHaveCount(1);
      await expect(page.getByRole("main")).toHaveAttribute("id", "main-content");
      await settledSurfaces(page);
      if (route === "/login" || route === "/signup") await checkWorkspacePrivacyContrast(page);
      const result = await new AxeBuilder({ page })
        .withRules(["color-contrast", "landmark-main-is-top-level", "landmark-no-duplicate-main", "landmark-unique"])
        .analyze();
      const violations = result.violations.map(({ id, nodes }) => ({
        id,
        nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary }))
      }));
      expect(violations, `${theme} ${route}: ${JSON.stringify(violations, null, 2)}`).toEqual([]);
    }
  });

  test(`${theme} professional credentials and validation remain readable`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.addInitScript((value) => localStorage.setItem("naksharix-theme", value), theme);
    let mutationRequests = 0;
    await page.route(/\/api\/auth\/(login|signup)$/, async (route) => {
      mutationRequests += 1;
      await route.abort();
    });
    for (const route of ["/login?role=professional", "/signup?role=professional"]) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await expect(page.locator("#professionalRole")).toBeVisible();
      await hydratedCredentials(page);
      await expect(page.locator("html")).toHaveClass(theme === "dark" ? /\bdark\b/ : /^(?!.*\bdark\b).*$/);
      await settledSurfaces(page);
      const professional = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
      expect(professional.violations, `${theme} ${route} professional panel`).toEqual([]);

      await page.locator("[data-auth-frame] form button[type=submit]").click();
      await expect(page.locator("#auth-email-error")).toBeVisible();
      await expect(page.locator("#auth-password-error")).toBeVisible();
      await settledSurfaces(page);
      const invalid = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
      expect(invalid.violations, `${theme} ${route} validation`).toEqual([]);
    }
    expect(mutationRequests).toBe(0);
  });
}

test("dark desktop utility icons remain visible at rest, hover and keyboard focus", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.addInitScript(() => localStorage.setItem("naksharix-theme", "dark"));
  for (const route of ["/reports/premium-kundli", "/signup"]) {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    for (const selector of ['.nx-header-desktop-actions button[aria-label="Toggle dark and light mode"]', '.nx-header-cart']) {
      const control = page.locator(selector);
      await expect(control).toBeVisible();
      await expect(control).toBeEnabled();
      for (const state of ["rest", "hover", "focus"]) {
        await page.mouse.move(0, 0);
        if (state === "hover") await control.hover();
        if (state === "focus") {
          await page.keyboard.press("Tab");
          await control.focus();
          await expect(control).toBeFocused();
        }
        await settledSurfaces(page);
        const contrast = await control.evaluate((element) => {
          const rgb = (value: string) => value.match(/[\d.]+/g)!.map(Number);
          const luminance = (value: number[]) => value.slice(0, 3).map(channel => channel / 255)
            .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
            .reduce((total, channel, index) => total + channel * [0.2126, 0.7152, 0.0722][index], 0);
          let node: Element | null = element;
          let background: number[] | undefined;
          while (node) {
            const style = getComputedStyle(node), color = rgb(style.backgroundColor);
            if (style.backgroundImage !== "none") throw new Error("Utility icon background needs a gradient-aware check");
            if (color.length === 3 || color[3] === 1) { background = color; break; }
            node = node.parentElement;
          }
          if (!background) throw new Error("No opaque utility icon background found");
          const foreground = luminance(rgb(getComputedStyle(element.querySelector("svg")!).color));
          const back = luminance(background);
          return (Math.max(foreground, back) + 0.05) / (Math.min(foreground, back) + 0.05);
        });
        expect(contrast, `${route} ${selector} ${state}`).toBeGreaterThanOrEqual(3);
        await control.evaluate(element => (element as HTMLElement).blur());
      }
    }
  }
});

test("report foregrounds stay readable in all supported languages", async ({ page, context }) => {
  test.setTimeout(90_000);
  const origin = new URL(test.info().project.use.baseURL as string || "http://127.0.0.1:3000").origin;
  for (const locale of ["en", "hi", "hinglish"]) {
    await context.addCookies([{ name: "naksharix-language", value: locale, url: origin }]);
    await page.goto("/reports/premium-kundli", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.locator("#main-content ul li").first()).toBeVisible();
    await settledSurfaces(page);
    const result = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
    expect(result.violations, `${locale}: ${JSON.stringify(result.violations, null, 2)}`).toEqual([]);
  }
});

test("calculator validation and revealed learning feedback remain readable", async ({ page }) => {
  const route="/free-calculators/name-number-calculator";
  const server=await page.request.get(route);
  expect(server.ok()).toBeTruthy();
  const serverForm=(await server.text()).match(/<form\b[^>]*data-focused-calculator="name-number"[^>]*>[\s\S]*?<\/form>/)?.[0];
  expect(serverForm).toBeTruthy();
  expect(serverForm).toMatch(/data-calculator-ready="false"/);
  expect(serverForm).toMatch(/method="post"/);
  const serverSubmit=serverForm?.match(/<button\b[^>]*type="submit"[^>]*>/)?.[0];
  expect(serverSubmit).toMatch(/\bdisabled(?:[=\s>])/);
  await page.goto(route, { waitUntil: "domcontentloaded" });
  const calculator=page.locator('form[data-focused-calculator="name-number"]');
  await expect(calculator).toHaveAttribute("data-calculator-ready","true");
  const submit=calculator.locator("button[type=submit]");
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(calculator.locator("[data-invalid=true]").first()).toBeVisible();
  expect(new URL(page.url()).pathname).toBe(route);
  expect(new URL(page.url()).search).toBe("");
  await settledSurfaces(page);
  const invalid = await new AxeBuilder({ page }).include("#main-content").withRules(["color-contrast"]).analyze();
  expect(invalid.violations, JSON.stringify(invalid.violations, null, 2)).toEqual([]);

  await page.goto("/learn", { waitUntil: "domcontentloaded" });
  const questions = page.getByRole("region", { name: "Learning self-check" }).locator("fieldset");
  await expect(questions).toHaveCount(4);
  for (let index = 0; index < 4; index += 1) {
    await questions.nth(index).getByRole("radio").first().check();
  }
  await page.getByRole("button", { name: "Check answers", exact: true }).click();
  await expect(page.getByText("Self-check: 1/4. Learning only; not an accredited result.")).toBeVisible();
  await settledSurfaces(page);
  const revealed = await new AxeBuilder({ page }).include("#main-content").withRules(["color-contrast"]).analyze();
  expect(revealed.violations, JSON.stringify(revealed.violations, null, 2)).toEqual([]);
});


// The server-side disabled guard is not an excuse for faded text. Exercise
// the actual hydration boundary with the Next scripts deliberately withheld,
// then sample the newly enabled control without waiting out a color transition.
for (const theme of ["light", "dark"] as const) {
  test(`${theme} Guna Milan submit keeps contrast before and through hydration`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.addInitScript((value) => localStorage.setItem("naksharix-theme", value), theme);
    let releaseScripts!: () => void;
    const scriptsAllowed = new Promise<void>((resolve) => { releaseScripts = resolve; });
    let withheld = 0;
    await page.route((url) => url.pathname.startsWith("/_next/static/") && url.pathname.endsWith(".js"), async (route) => {
      withheld++;
      await scriptsAllowed;
      await route.continue();
    });
    const form = page.locator('form[data-focused-calculator="guna-milan"]');
    const button = form.locator('button[type="submit"]');
    const measureContrast = () => button.evaluate((element) => {
      const style = getComputedStyle(element);
      const rgb = (value: string) => value.match(/[\d.]+/g)?.map(Number) ?? [];
      const luminance = (color: number[]) => color.slice(0, 3)
        .map(channel => channel / 255)
        .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
        .reduce((total, channel, index) => total + channel * [0.2126, 0.7152, 0.0722][index], 0);
      const front = rgb(style.color), back = rgb(style.backgroundColor);
      if (front.length < 3 || back.length < 3 || (front[3] ?? 1) !== 1 ||
          (back[3] ?? 1) !== 1 || style.backgroundImage !== "none") {
        throw new Error("Calculator contrast requires a measured opaque foreground and background");
      }
      const a = luminance(front), b = luminance(back);
      return { ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
        opacity: Number(style.opacity), transitions: style.transitionProperty.split(",").map(value => value.trim()) };
    });
    const check = async () => {
      const result = await measureContrast();
      expect(result.opacity).toBe(1);
      expect(result.ratio).toBeGreaterThanOrEqual(4.5);
      for (const property of result.transitions) expect(["transform", "box-shadow", "none"]).toContain(property);
    };
    try {
      const response = await page.goto("/free-calculators/guna-milan-calculator", { waitUntil: "commit" });
      expect(response?.status()).toBe(200);
      await expect(form).toHaveAttribute("data-calculator-ready", "false");
      await expect(form).toHaveAttribute("aria-busy", "true");
      await expect(button).toBeDisabled();
      await expect.poll(() => withheld).toBeGreaterThan(0);
      await expect(button).toHaveCSS("background-color", "rgb(105, 88, 96)");
      await check();
    } finally {
      releaseScripts();
    }
    await expect(form).toHaveAttribute("data-calculator-ready", "true");
    await expect(button).toBeEnabled();
    await check();
    await expect(form).toHaveAttribute("aria-busy", "false");
    await expect(page.locator("html")).toHaveClass(theme === "dark" ? /\bdark\b/ : /^(?!.*\bdark\b).*$/);
    for (let frame = 0; frame < 3; frame++) {
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())));
      await check();
    }
  });
}
