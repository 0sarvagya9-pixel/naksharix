import { expect, test, type Page } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
type TestRole = "ASTROLOGER" | "CONSULTANT" | "USER";

async function mockAccount(page: Page, role: TestRole) {
  await page.route("**/api/auth/me", async route => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: { user: {
          id: "role-navigation-test",
          name: role === "USER" ? "Visitor" : "Mahesh",
          email: "role-navigation@example.test",
          role, effectiveRole: role, isAdminLogin: false
        } }
      })
    });
  });
}

test.describe("role-aware navigation and readable profile menu", () => {
  for (const role of ["ASTROLOGER", "CONSULTANT"] as const) {
    test(`${role} account can navigate from public header to its professional dashboard`, async ({ page }) => {
      // This viewport fits the full header before the extra 2xl dashboard
      // shortcut appears. Wider content may correctly use compact navigation.
      await page.setViewportSize({ width: 1440, height: 900 });
      await mockAccount(page, role);
      await page.goto(new URL("/", baseURL).toString(), { waitUntil: "domcontentloaded" });
      const trigger = page.getByRole("button", { name: "My Account — Account menu for Mahesh", exact: true });
      await expect(trigger).toBeVisible();
      await trigger.click();
      const dashboard = page.getByRole("menuitem", { name: "Astrologer Dashboard" });
      await expect(dashboard).toBeVisible();
      await expect(dashboard).toHaveAttribute("href", "/astrologer/dashboard");
      await expect(page.getByRole("menuitem", { name: "Professional Profile" })).toHaveAttribute("href", "/astrologer/profile");
      await expect(page.getByRole("menuitem", { name: /Admin Panel/i })).toHaveCount(0);

      // Preserve the visible account popover's paired foreground and surface.
      const contrast = await dashboard.evaluate(node => {
        const style = getComputedStyle(node);
        return { foreground: style.color, background: style.backgroundColor };
      });
      expect(contrast.foreground).toBe("rgb(255, 255, 255)");
      expect(contrast.background).toBe("rgb(116, 38, 59)");
      await page.keyboard.press("Escape");
      await expect(dashboard).toHaveCount(0);
      await expect(trigger).toBeFocused();
    });

    test(`${role} retains dashboard and profile access when the wide header needs to compact`, async ({ page }) => {
      await page.setViewportSize({ width: 1600, height: 900 });
      await mockAccount(page, role);
      await page.goto(new URL("/", baseURL).toString(), { waitUntil: "domcontentloaded" });
      await expect(page.getByRole("button", { name: "My Account — Account menu for Mahesh", exact: true, includeHidden: true })).toHaveCount(1);
      await page.evaluate(() => document.fonts.ready);
      const opener = page.getByRole("button", { name: "Open navigation menu", exact: true });
      // The professional 2xl shortcut overfills this capped row in every
      // supported browser. Wait for the measured compact layout: isVisible()
      // is an immediate snapshot and can choose the pre-measurement branch.
      // The separate 1440px cases retain full account-popover coverage.
      await expect(opener).toBeVisible();
      await expect(page.locator("header[data-header-compact]")).toHaveAttribute("data-header-compact", "true");
      await opener.click();
      const dialog = page.getByRole("dialog", { name: "Navigation menu", exact: true });
      await expect(dialog.getByRole("link", { name: "Astrologer Dashboard", exact: true })).toHaveAttribute("href", "/astrologer/dashboard");
      await expect(dialog.getByRole("link", { name: "Professional Profile", exact: true })).toHaveAttribute("href", "/astrologer/profile");
      await expect(dialog.getByRole("link", { name: "Sign in", exact: true })).toHaveCount(0);
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      await expect(opener).toBeFocused();
      const dimensions = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, viewport: innerWidth }));
      expect(dimensions.width).toBeLessThanOrEqual(dimensions.viewport + 2);
    });
  }

  test("regular member never gets the protected astrologer dashboard entry", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await mockAccount(page, "USER");
    await page.goto(new URL("/", baseURL).toString(), { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "My Account — Account menu for Visitor", exact: true }).click();
    await expect(page.getByRole("menuitem", { name: "Astrologer Dashboard" })).toHaveCount(0);
    await expect(page.getByRole("menuitem", { name: /My Profile/i })).toBeVisible();
  });

  test("small-screen astrologer sees workspace links instead of misleading sign in", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockAccount(page, "ASTROLOGER");
    await page.goto(new URL("/", baseURL).toString(), { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    const dialog = page.getByRole("dialog", { name: "Navigation menu" });
    await expect(dialog).toBeVisible();
    const dashboard = dialog.getByRole("link", { name: "Astrologer Dashboard" });
    await expect(dashboard).toBeVisible();
    await expect(dashboard).toHaveAttribute("href", "/astrologer/dashboard");
    await expect(dialog.getByRole("link", { name: "Sign in" })).toHaveCount(0);
    await expect(dialog.getByRole("link", { name: "Professional Profile" })).toHaveAttribute("href", "/astrologer/profile");
    const overflow = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth
    }));
    expect(overflow.document).toBeLessThanOrEqual(overflow.viewport + 2);
  });
});


test("signed-out desktop header finishes account lookup and keeps login access", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  // Observe the real request completion. Reading its body before this event
  // would conceal an unread error body in the application.
  const finished = page.waitForEvent("requestfinished", {
    predicate: request => new URL(request.url()).pathname === "/api/auth/me",
    timeout: 10_000
  });
  const [request] = await Promise.all([
    finished,
    page.goto(new URL("/blog/lagna-vs-rashi", baseURL).toString(), { waitUntil: "domcontentloaded" })
  ]);
  expect((await request.response())?.status()).toBe(401);
  await expect(page.locator(".nx-gallery-account a[href='/login']")).toBeVisible();
  await expect(page.getByRole("button", { name: /Account menu for/ })).toHaveCount(0);
});

test("signed-out mobile drawer finishes its account lookup and keeps sign in", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const initialLookup = page.waitForEvent("requestfinished", {
    predicate: request => new URL(request.url()).pathname === "/api/auth/me",
    timeout: 10_000
  });
  const [initialRequest] = await Promise.all([
    initialLookup,
    page.goto(new URL("/blog/lagna-vs-rashi", baseURL).toString(), { waitUntil: "domcontentloaded" })
  ]);
  expect((await initialRequest.response())?.status()).toBe(401);
  const drawerLookup = page.waitForEvent("requestfinished", {
    predicate: request => new URL(request.url()).pathname === "/api/auth/me",
    timeout: 10_000
  });
  const [drawerRequest] = await Promise.all([
    drawerLookup,
    page.getByRole("button", { name: "Open navigation menu", exact: true }).click()
  ]);
  expect((await drawerRequest.response())?.status()).toBe(401);
  const dialog = page.getByRole("dialog", { name: "Navigation menu", exact: true });
  await expect(dialog.getByRole("link", { name: "Sign in", exact: true })).toHaveAttribute("href", "/login");
  await expect(dialog.getByRole("link", { name: "Astrologer Dashboard", exact: true })).toHaveCount(0);
});

test("public recruitment and legacy onboarding preserve verified signup without exposing the private portal", async ({ page }) => {
  await page.goto(new URL("/join-astrologer", baseURL).toString(), { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/\/join-astrologer\/?$/);
  await expect(page.getByRole("heading", { name: "Apply as an Astrologer" })).toBeVisible();
  await expect(page.getByText(/Approval is guaranteed once your application passes verification\. Bookings and income are not guaranteed\./)).toBeVisible();
  await expect(page.getByRole("link", { name: "Create professional account" })).toHaveAttribute("href", "/signup?role=professional");
  await expect(page.getByRole("link", { name: "Professional sign in" })).toHaveAttribute("href", "/auth/astrologer-login");
  await expect(page.getByRole("complementary", { name: "Astrologer portal sidebar" })).toHaveCount(0);
  await page.getByRole("link", {name:"Create professional account"}).click();
  await expect(page).toHaveURL(/\/signup\?role=professional$/);
  await expect(page.locator("#professionalRole")).toBeVisible();
  await page.goto(new URL("/astrologer/onboarding", baseURL).toString(), { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(url => url.pathname === "/signup" && url.searchParams.get("role") === "professional" && url.searchParams.get("redirectTo") === "/astrologer/profile");
  await expect(page.locator("#professionalRole")).toHaveValue("ASTROLOGER");
  await expect(page.getByRole("complementary", { name: "Astrologer portal sidebar" })).toHaveCount(0);
  await page.goto(new URL("/astrologer/dashboard", baseURL).toString(), { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/\/(?:auth\/)?login(?:\?|$)/);
});
