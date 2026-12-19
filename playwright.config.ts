import { randomInt } from "node:crypto";

import { defineConfig, devices } from "@playwright/test";

/**
 * Each run presents its own documentation-range client address (RFC 5737), so
 * the app's per-client rate limits do not carry over between local runs.
 */
const runClientIp = `198.51.100.${randomInt(1, 255)}`;

/**
 * End-to-end tests for the core journey. They need a running Supabase stack
 * (with Mailpit for confirmation emails) and the app's environment variables;
 * see docs/DEVELOPMENT.md. The app is built and served by `npm run start`.
 */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "off",
    extraHTTPHeaders: { "x-real-ip": runClientIp },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run start",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
