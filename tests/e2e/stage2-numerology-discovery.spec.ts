import { expect, test } from "@playwright/test";

// This published page title is a public synthetic query. This test checks
// discovery and the existing number selector, not a personal-month calculation.
test("numerology discovery opens the scope guide and updates the selected number", async ({ page, context, baseURL }) => {
  if (!baseURL) throw new Error("A configured application base URL is required");
  await context.addCookies([{ name: "naksharix-language", value: "en", url: baseURL }]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const title = "Numerology Monthly Horoscope";
  await page.goto("/search?" + new URLSearchParams({ q: title }));
  const main = page.locator("main");
  await expect(main).toHaveCount(1);
  await expect(main.getByRole("searchbox")).toHaveValue(title);
  const result = main.locator("[data-search-results] > a").first();
  await expect(result).toHaveAttribute("href", "/numerology-monthly-horoscope");
  await expect(result).toHaveAttribute("lang", "en");
  await expect(result.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await result.click();
  await expect(page).toHaveURL(new URL("/numerology-monthly-horoscope", baseURL).href);
  await expect(main.getByRole("heading", { name: title, level: 1, exact: true })).toBeVisible();

  const scope = main.getByText("No. This page lets you select a number from 1 to 9 and read general reflection prompts associated with it. It does not use your name, birth date or the calendar month to calculate a personal result. The displayed theme is symbolic guidance, not an individual forecast.", { exact: true });
  await expect(main.getByRole("heading", { name: "Is this a Personal Month calculation?", exact: true })).toBeVisible();
  await expect(scope).toHaveCount(1);
  await expect(scope).toBeVisible();
  const selector = main.getByLabel("Select numerology number", { exact: true });
  await expect(selector).toHaveValue("1");
  await expect(main.locator("#horoscope-result").getByRole("heading", { name: "Number 1 Monthly Numerology Horoscope", exact: true })).toBeVisible();
  await selector.selectOption("9");
  await expect(selector).toHaveValue("9");
  const changed = main.locator("#horoscope-result").getByRole("heading", { name: "Number 9 Monthly Numerology Horoscope", exact: true });
  await expect(changed).toBeVisible();
  await changed.scrollIntoViewIfNeeded();
  await expect(changed).toBeInViewport();
  await expect(main.locator("#horoscope-result").getByRole("heading", { name: "Number 1 Monthly Numerology Horoscope", exact: true })).toHaveCount(0);
  await scope.scrollIntoViewIfNeeded();
  await expect(scope).toBeInViewport();
});
