import { defineConfig } from "@playwright/test";
// E2E_BASE_URL and E2E_API_URL point at a running web app and API.
// E2E_BROWSER picks chromium (default), firefox or webkit.
const browserName = (process.env.E2E_BROWSER || "chromium") as
  | "chromium"
  | "firefox"
  | "webkit";
const reports = process.env.E2E_REPORT_DIR || "../reports/e2e";
export default defineConfig({
  testDir: "./e2e",
  timeout: 90000,
  expect: { timeout: 20000 },
  workers: 1,
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://127.0.0.1:4173",
    browserName,
    headless: true,
  },
  reporter: [
    ["list"],
    ["json", { outputFile: `${reports}/e2e-${browserName}.json` }],
  ],
  outputDir: "test-results",
});
