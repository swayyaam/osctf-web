import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end against a PRODUCTION build, not the dev server.
 *
 * The things worth testing here — that the palette's chunk loads on demand, that a `.md`
 * route is prerendered, that content negotiation works — behave differently under `next
 * dev`, so testing there would test something the site never ships.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: process.env.CI !== undefined,
  retries: process.env.CI !== undefined ? 1 : 0,
  reporter: process.env.CI !== undefined ? "github" : "list",
  use: {
    baseURL: "http://127.0.0.1:3210",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm exec next start -p 3210 -H 127.0.0.1",
    url: "http://127.0.0.1:3210",
    reuseExistingServer: process.env.CI === undefined,
    timeout: 120_000,
  },
});
