import { expect, test } from "@playwright/test";

// Check the compiled document with JavaScript disabled. Finding the words in
// response HTML alone misses content trapped in React's hidden streamed slots.
test.describe("visible initial route content", () => {
  test.use({ javaScriptEnabled: false });

  for (const route of [
    { path: "/", heading: /Discover your cosmic journey\./, link: "Create Free Kundli", href: "/kundli" },
    { path: "/festival-calendar", heading: "Hindu Festival Calendar and Vrat Dates", link: "Local Panchang", href: "/panchang" },
  ]) {
    test(`${route.path} exposes its heading and primary link without JavaScript`, async ({ page }) => {
      const response = await page.goto(route.path, { waitUntil: "load" });
      expect(response?.status()).toBe(200);
      const main = page.locator("main");
      await expect(main).toHaveCount(1);
      await expect(main.getByRole("heading", { level: 1, name: route.heading })).toBeVisible();
      const link = main.getByRole("link", { name: route.link, exact: true }).first();
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", route.href);
      const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
      expect(new URL(canonical!).pathname).toBe(route.path);
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await expect(main.getByRole("status").filter({ hasText: "Aligning your stars" })).toHaveCount(0);
    });
  }
});

test("the home route remains usable while a client navigation is delayed", async ({ page }) => {
  let release!: () => void;
  let observed!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  const requested = new Promise<void>(resolve => { observed = resolve; });
  await page.route("**/kundli?*", async route => {
    if (route.request().headers().rsc !== "1") return route.continue();
    // Hold both speculative and navigation responses; neither can populate
    // the route cache before the real link click and pending-state assertion.
    observed();
    await held;
    await route.continue();
  });
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/", { waitUntil: "load" });
  const heading = page.locator("main").getByRole("heading", { level: 1, name: /Discover your cosmic journey\./ });
  await expect(heading).toBeVisible();
  try {
    await page.locator("main").getByRole("link", { name: "Create Free Kundli", exact: true }).first().click();
    await Promise.race([requested, new Promise((_, reject) => setTimeout(() => reject(new Error("Expected a real Kundli RSC navigation")), 8000))]);
    await expect.poll(async () =>
      await heading.isVisible() || await page.locator('main [role="status"]').first().isVisible()
    ).toBe(true);
    await expect(page.locator("header").first()).toBeVisible();
  } finally {
    release();
  }
  await expect(page).toHaveURL(/\/kundli(?:\?|$)/);
  await expect(page.locator("main h1").first()).toBeVisible();
  expect(errors).toEqual([]);
});

for (const path of ["/dashboard", "/admin", "/astrologer/dashboard"]) {
  test(`the protected ${path} layout retains its anonymous redirect`, async ({ page }) => {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
    await expect(page.locator("main")).toHaveCount(1);
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
  });
}
