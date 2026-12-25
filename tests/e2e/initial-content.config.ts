import { defineConfig } from "@playwright/test";
import { resolve } from "node:path";
import base from "./playwright.config";

export default defineConfig({
  ...base,
  testMatch: ["initial-content.spec.ts"],
  reporter: [["line"], ["json", { outputFile: resolve(__dirname, "../../initial-content-results.json") }]],
});
