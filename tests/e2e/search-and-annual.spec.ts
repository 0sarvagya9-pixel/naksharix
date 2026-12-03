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
});
