import { test, expect } from "@playwright/test";

for (const locale of ["en", "hi", "hinglish"] as const) {
  test(`public search respects query and empty results in ${locale}`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "naksharix-language", value: locale, url: baseURL! }]);
    await page.goto("/search?q=kundli");
    const form = page.getByRole("search");
    const input = form.getByRole("searchbox");
    await expect(input).toHaveValue("kundli");
    const results = page.locator("[data-search-results]");
    await expect(results.locator('a[href="/kundli"]')).toBeVisible();
    await expect(results.locator('a[href="/reports/premium-kundli"]')).toBeVisible();
    await expect(results.locator('a[href="/shop/5-mukhi-rudraksha"]')).toHaveCount(0);
    await input.fill("rudraksha");
    await input.press("Enter");
    await expect(page).toHaveURL(/\/search\?q=rudraksha$/);
    await expect(results.locator('a[href="/shop"]')).toBeVisible();
    await expect(results.locator('a[href="/kundli"]')).toHaveCount(0);
    await input.fill("zzzz-no-match-9274");
    await form.getByRole("button").click();
    await expect(page).toHaveURL(/q=zzzz-no-match-9274/);
    await expect(results.locator("a")).toHaveCount(0);
    await expect(page.getByText(locale === "hi" ? "कोई परिणाम नहीं मिला।" : locale === "hinglish" ? "Koi result nahi mila." : "No matching results.", { exact: false })).toBeVisible();
    await expect(page.locator("main")).toHaveCount(1);
    await input.fill("");
    await input.press("Enter");
    await expect(results.locator("a")).toHaveCount(6);
  });
}

for (const [route, october] of [["/hi/yearly-horoscope-2027", "अक्टूबर 2027"], ["/yearly-horoscope-2027", "October 2027"]]) {
  test(`annual month labels agree with SSR after hydration: ${route}`, async ({ page }) => {
    const hydrationErrors: string[] = [];
    page.on("pageerror", error => hydrationErrors.push(error.message));
    page.on("console", message => {
      if (message.type() === "error" && /hydrat|#418|did not match/i.test(message.text())) hydrationErrors.push(message.text());
    });
    const response = await page.request.get(route);
    expect(response.ok()).toBeTruthy();
    const html = await response.text();
    const serverLabels = [...html.matchAll(/<time\b[^>]*dateTime="2027-\d{2}-01"[^>]*>([^<]+)<\/time>/gi)].map(match => match[1]);
    expect(serverLabels).toHaveLength(12);
    await page.goto(route);
    await expect(page.locator("time").filter({ hasText: october })).toBeVisible();
    await expect(page.locator("time")).toHaveText(serverLabels);
    await page.locator("#annual-rashi").selectOption("Pisces");
    await expect(page.locator('main [role="status"]')).toContainText(route.startsWith("/hi/") ? "मीन" : "Pisces");
    await expect(page.locator("time")).toHaveText(serverLabels);
    expect(hydrationErrors).toEqual([]);
    await expect(page.locator("main")).toHaveCount(1);
  });
}

test("a Tarot search opens the specific card disclosure across client navigation", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "naksharix-language", value: "en", url: baseURL! }]);
  await page.goto("/search?q=tarot+the+fool+reversed");
  const result = page.locator("[data-search-results] a").first();
  await expect(result).toHaveAttribute("href", "/tarot#tarot-card-the-fool");
  await expect(result).toContainText("Which risk deserves a closer look before you begin?");
  await result.click();
  await expect(page).toHaveURL(/\/tarot#tarot-card-the-fool$/);
  const definition = page.locator("#tarot-card-the-fool");
  await expect(definition).toBeFocused();
  await expect(definition).toBeInViewport();
  await expect(definition.getByText("Which risk deserves a closer look before you begin?", { exact: true })).toBeVisible();
});

test("a festival date link opens its month and focuses the observance", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/festival-calendar");
  const target = page.locator("details:not([open]) h3[id^=observance-]").first();
  test.skip(await target.count() === 0, "This calendar window contains no collapsed future dates.");
  const id = await target.getAttribute("id");
  await page.evaluate(id => { window.location.hash = id!; }, id);
  const heading = page.locator(`#${id}`);
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport();
  await expect(heading.locator("xpath=ancestor::details[1]")).toHaveAttribute("open", "");
  // Force a full document entry to the same selected fragment.
  await page.goto("/about");
  await page.goto("/festival-calendar#" + id);
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport();
});

// Exercise the exact pre-hydration race, not a relaxed focus assertion.
for (const route of ["/festival-calendar", "/hi/festival-calendar"]) {
  test(`festival fragment survives initial router URL replacement: ${route}`, async ({ page }) => {
    // Native fragment reveal may focus a heading while React is still blocked.
    // Observe the actual component effect, not just the browser's focus state.
    await page.addInitScript(() => {
      window.addEventListener("naksharix:festival-fragment-hydrated", () => {
        (window as Window & { __nxFestivalHydrated?: boolean }).__nxFestivalHydrated = true;
      });
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    let heldScripts = 0;
    await page.route(/\/_next\/static\/chunks\/.*\.js(?:\?.*)?$/, async request => {
      heldScripts++;
      await held;
      await request.continue();
    });
    try {
      await page.goto(route, { waitUntil: "commit" });
      const hidden = page.locator("details:not([open]) h3[id^=observance-]").first();
      await hidden.waitFor({ state: "attached" });
      await expect.poll(() => heldScripts).toBeGreaterThan(0);
      const id = await hidden.getAttribute("id");
      expect(id).toBeTruthy();
      await page.evaluate(id => { window.location.hash = id!; }, id);
      await expect.poll(() => page.evaluate(() => location.hash)).toBe("#" + id);
      // Exercise the real same-document popstate order as well as the initial
      // App Router URL replacement while the JS chunks remain withheld.
      const result = await page.evaluate(() => {
        window.dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
        history.replaceState({ ...history.state, __NA: true }, "", location.pathname + location.search);
        return location.hash;
      });
      expect(result).toBe("#" + id);
      release();
      await expect.poll(() => page.evaluate(() =>
        (window as Window & { __nxFestivalHydrated?: boolean }).__nxFestivalHydrated === true
      ), { timeout: 15000 }).toBe(true);
      const heading = page.locator("#" + id);
      await expect(heading).toBeFocused();
      await expect(heading).toBeInViewport();
      await expect(heading.locator("xpath=ancestor::details[1]")).toHaveAttribute("open", "");
      // Once hydration has completed, clearing a fragment is not intercepted.
      await page.evaluate(() => history.replaceState(history.state, "", location.pathname + location.search));
      await expect.poll(() => page.evaluate(() => location.hash)).toBe("");
    } finally { release(); }
  });
}

test("named Yoga and Guna factors open the same explanation shown in search", async ({ page }) => {
  for (const [heading, path] of [["Bhadra Yoga", "/free-calculators/yoga-calculator"], ["Tara in Guna Milan", "/kundli-matching"]]) {
    await page.goto(`/search?q=${encodeURIComponent(heading)}`);
    const result = page.locator("[data-search-results] a").first();
    const href = await result.getAttribute("href");
    expect(href?.startsWith(path + "#answer-")).toBeTruthy();
    await expect(result).toContainText(heading === "Bhadra Yoga" ? "Gemini or Virgo" : "1.5 points");
    await result.click();
    const target = page.locator(`[id="${href!.split("#")[1]}"]`);
    await expect(target.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    await expect(target).toBeInViewport();
    await expect(target).toBeFocused();
    await expect(target).toContainText(heading === "Bhadra Yoga" ? "not a measurement of intelligence" : "combined maximum of 3");
  }
});

test.describe("French browser with the published English fallback", () => {
  test.use({ locale: "fr-FR" });
  test("English reference search works while unreleased source names stay gated", async ({ page }) => {
    test.skip(process.env.GLOBAL_LANGUAGE_PREVIEW === "true", "This case verifies the normal published locale gate");
    await page.goto("/search?" + new URLSearchParams({ q: "Drekkana" }));
    expect(await page.evaluate(() => navigator.language)).toBe("fr-FR");
    await expect(page.locator('[data-search-results] a[href="/learn#drekkana-d3"]')).toBeVisible();
    await page.goto("/search?" + new URLSearchParams({ q: "Râhu" }));
    await expect(page.locator('[data-search-results] a[href="/transits#lunar-node-rahu"]')).toHaveCount(0);
  });
});

test("Hinglish readers can open English reference names without switching the interface", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "naksharix-language", value: "hinglish", url: baseURL! }]);
  for (const [query, href] of [["Drekkana", "/learn#drekkana-d3"], ["Dvadashi", "/panchang#panchang-tithi-dwadashi"],
    ["Rahu", "/transits#lunar-node-rahu"], ["Rudrabhisheka", "/puja-calendar#puja-rudrabhishek"]]) {
    await page.goto("/search?" + new URLSearchParams({ q: query }));
    const result = page.locator(`[data-search-results] a[href="${href}"]`);
    await expect(result).toBeVisible();
    await expect(result).toHaveAttribute("lang", "en");
    expect((await context.cookies()).find(cookie => cookie.name === "naksharix-language")?.value).toBe("hinglish");
  }
});
