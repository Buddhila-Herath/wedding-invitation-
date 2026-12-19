import { defineConfig, devices } from "@playwright/test";
import { E2E_ENV, E2E_PORT, REALTIME_ENV, REALTIME_PORT } from "./tests/e2e/env";

/**
 * Browser tests of the whole user journey, against a production build and an isolated database.
 * Needs: `npm run db:local` (or MONGODB_URI pointing at a disposable server) and `npm run build`.
 * Run: `npm run test:e2e`.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never", outputFolder: "e2e-report" }]],
  outputDir: "e2e-results",
  globalSetup: "./tests/e2e/global-setup.ts",
  use: { baseURL: `http://localhost:${E2E_PORT}`, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], launchOptions: { args: ["--mute-audio"] } } },
    // Opt-in: CROSS_BROWSER=1 npx playwright test --project=firefox --project=webkit --project=mobile-safari --project=mobile-chrome
    ...(process.env.CROSS_BROWSER ? [
      { name: "firefox", testMatch: /cross-browser\.spec\.ts/, use: { ...devices["Desktop Firefox"] } },
      { name: "webkit", testMatch: /cross-browser\.spec\.ts/, use: { ...devices["Desktop Safari"] } },
      { name: "mobile-safari", testMatch: /cross-browser\.spec\.ts/, use: { ...devices["iPhone 13"] } },
      { name: "mobile-chrome", testMatch: /cross-browser\.spec\.ts/, use: { ...devices["Pixel 7"] } },
    ] : []),
  ],
  webServer: [
    {
      command: "node realtime-server/server.mjs",
      url: `http://localhost:${REALTIME_PORT}/health`,
      env: REALTIME_ENV,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: `node node_modules/next/dist/bin/next start -p ${E2E_PORT}`,
      url: `http://localhost:${E2E_PORT}/api/health`,
      env: E2E_ENV,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
