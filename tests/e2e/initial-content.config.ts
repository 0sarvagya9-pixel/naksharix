import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

export default defineConfig({
  ...base,
  testMatch: ["initial-content.spec.ts"],
  reporter: [["line"], ["json", { outputFile: "initial-content-results.json" }]],
});
