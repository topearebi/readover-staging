import { defineConfig, devices } from "@playwright/test";

// Browser smoke tests for the visible app (RO-17). Development-only: this is
// NOT part of `npm test` or the shipped app (decision 0009). It serves the
// build-free app with the repo's own dev server and drives it in headless
// Chromium. Run: `npm run test:browser` (after `npm install` and
// `npx playwright install chromium`).
const PORT = process.env.PORT || "4173";
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "./tests/browser",
  fullyParallel: true,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "node server.js",
    url: `${BASE_URL}/`,
    // Fail loudly if the port is already taken, rather than testing a stale
    // server left on it (RO-17 review, 2026-12-21).
    reuseExistingServer: false,
    timeout: 30000,
    env: { PORT },
  },
});
