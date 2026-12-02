import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";

function absolute(pathname: string) {
  return new URL(pathname, baseURL).toString();
}

test.describe("Naksharix WCAG release audit", () => {
  for (const pathname of ["/", "/pricing", "/consultation", "/login", "/signup", "/ai-astrologer", "/shop"]) {
    test(`${pathname} has no serious or critical WCAG violations`, async ({ page }) => {
      await page.goto(absolute(pathname), { waitUntil: "domcontentloaded" });
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      const blocking = results.violations
        .filter((violation) => violation.impact === "critical" || violation.impact === "serious")
        .map((violation) => ({
          id: violation.id,
          impact: violation.impact,
          help: violation.help,
          nodes: violation.nodes.map((node) => node.target.join(" "))
        }));
      expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
    });
  }
});


test("keyboard users can skip repeated navigation", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Mobile Safari keyboard focus differs from desktop tab navigation");
  await page.goto(absolute("/"), { waitUntil: "domcontentloaded" });
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
});

test("mobile navigation opens and navigates without leaving the drawer open", async ({ page }) => {
  // Exercise the responsive drawer at a real narrow viewport in all engines.
  await page.setViewportSize({width:390,height:844});
  await page.goto(absolute("/"), { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  const dialog = page.getByRole("dialog", { name: "Navigation menu" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("link", { name: "Shop", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/shop(?:\?|$)/);
});

test("Hindi mobile navigation opens the published Hindi Kundli page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(absolute("/hi"), { waitUntil: "domcontentloaded" });
  await expect(page.locator('[data-nav-parent="more"]')).toHaveAttribute("data-menu-ready", "true");
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  const dialog = page.getByRole("dialog", { name: "Navigation menu" });
  await expect(dialog.getByRole("link", { name: "होम", exact: true })).toHaveAttribute("href", "/hi");
  await expect(dialog.getByRole("link", { name: "हमारे बारे में", exact: true })).toHaveAttribute("href", "/hi/about");
  await dialog.getByRole("link", { name: "कुंडली", exact: true }).click();
  await expect(page).toHaveURL(absolute("/hi/free-kundli"));
  await expect(dialog).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
});
