import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: ["release.spec.ts", "accessibility.spec.ts", "editorial-home.spec.ts", "visual-reference.spec.ts", "astrologer-navigation.spec.ts", "booking-reliability.spec.ts", "royal-vedic.spec.ts", "reference-hero.spec.ts", "navigation-dropdown.spec.ts", "site-notification-center.spec.ts", "responsive-core.spec.ts", "original-requirement-closure.spec.ts", "report-customer-journey.spec.ts", "readable-surfaces.spec.ts", "search-and-annual.spec.ts", "stage1-owned-discovery.spec.ts", "stage2-numerology-discovery.spec.ts", "ask-ai-astro-widget.spec.ts", "royal-zodiac-horoscope.spec.ts", "global-languages.spec.ts", "global-language-preview.spec.ts", "shop-expansion.spec.ts", "calculator-localization.spec.ts"],
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  retries: 0,
  reporter: "line",
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure"
  },
  projects: [
    { name: "chromium-desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox-desktop", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit-iphone", use: { ...devices["iPhone 13"] } }
  ]
});
