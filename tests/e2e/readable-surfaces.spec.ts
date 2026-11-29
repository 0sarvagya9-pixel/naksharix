import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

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

for (const theme of ["light", "dark"] as const) {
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
  await page.goto("/free-calculators/name-number-calculator", { waitUntil: "domcontentloaded" });
  await page.locator("form button[type=submit]").click();
  await expect(page.locator("form [data-invalid=true]").first()).toBeVisible();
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
