import { expect, test } from "@playwright/test";

test("editing birth details discards a late response for the previous inputs", async ({ page }) => {
  await page.goto("/calculators");
  const name = page.locator('input[data-field="name"]');
  const date = page.locator('input[data-field="birthDate"]');
  const submit = page.locator('form:has(input[data-field="birthDate"]) button[type=submit]');
  await expect(submit).toBeEnabled();
  await name.fill("Sample Person");
  await date.fill("1990-01-15");

  let release!: () => void;
  const untilEdited = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/calculators/core", async route => {
    await untilEdited;
    await route.fulfill({ status: 200, json: { data: { calculators: { moonSign: "Aries" } } } });
  });
  const started = page.waitForRequest(request => request.url().endsWith("/api/calculators/core"));
  await submit.click();
  await started;
  await date.fill("2000-04-02");
  const finished = page.waitForResponse(response => response.url().endsWith("/api/calculators/core"));
  release();
  await (await finished).finished();
  await expect(page.getByText("Enter your birth details to see the calculated values.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Explore traditional two-person Kundli matching" })).toHaveCount(0);
  await expect(submit).toBeEnabled();
});

test("Arabic preview explains the Roman spelling requirement on the numerology form", async ({ page, context, baseURL }) => {
  test.skip(process.env.GLOBAL_LANGUAGE_PREVIEW !== "true", "Requires regional preview mode");
  await context.addCookies([{ name: "naksharix-preview-language", value: "ar", url: baseURL ?? "http://127.0.0.1:3000" }]);
  await page.goto("/numerology");
  const form = page.locator("form").filter({ has: page.locator("input[type=date]") });
  await expect(form.getByRole("heading", { name: "احسب تقرير علم الأعداد" })).toBeVisible();
  await form.getByLabel("الاسم الكامل").fill("اسم");
  await form.locator("input[type=date]").fill("1990-01-15");
  await form.getByRole("button", { name: "احسب التقرير" }).click();
  await expect(form.getByText("تتطلب هذه الطريقة كتابة الاسم كاملاً بالحروف اللاتينية من A إلى Z.")).toBeVisible();
});
