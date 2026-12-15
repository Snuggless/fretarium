import { defineConfig, devices } from "@playwright/test";

import { normalizeBasePath } from "./lib/base-path";

const basePath = normalizeBasePath(process.env.NEXT_PUBLIC_BASE_PATH);
const performanceTestPattern = /performance\.spec\.ts$/;
const functionalProjectNames = [
  "desktop-chromium",
  "mobile-chromium",
  "firefox",
  "mobile-webkit",
];

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://127.0.0.1:4173${basePath}/`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "desktop-chromium",
      testIgnore: performanceTestPattern,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile-chromium",
      testIgnore: performanceTestPattern,
      use: { ...devices["Pixel 7"] },
    },
    {
      name: "firefox",
      testIgnore: performanceTestPattern,
      use: { ...devices["Desktop Firefox"] },
    },
    {
      name: "mobile-webkit",
      testIgnore: performanceTestPattern,
      use: { ...devices["iPhone 13"] },
    },
    {
      name: "performance-chromium",
      testMatch: performanceTestPattern,
      dependencies: functionalProjectNames,
      fullyParallel: false,
      retries: 0,
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "node scripts/serve-static.mjs",
    url: `http://127.0.0.1:4173${basePath}/`,
    reuseExistingServer: !process.env.CI,
  },
});
