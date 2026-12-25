import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

// Additive ML-SEO-08 run. Keep the existing complete browser suite unchanged.
export default defineConfig({
  ...base,
  testMatch: ["approved-locale-seo.spec.ts"],
  reporter: [["line"], ["json", { outputFile: resolve(__dirname, "../../test-results/approved-locales-results.json") }]]
});
