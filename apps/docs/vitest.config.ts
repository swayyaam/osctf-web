import { defineConfig } from "vitest/config";

/**
 * `apps/docs` holds routing and composition, so there is nothing here for a unit test to
 * cover — the logic lives in packages, and the behaviour lives in the Playwright suite.
 *
 * The exclusion matters: `e2e/` is written for Playwright's runner, and Vitest picking it
 * up fails on an import it cannot resolve rather than on anything real.
 */
export default defineConfig({
  test: {
    include: ["**/*.test.ts", "**/*.test.tsx"],
    exclude: ["e2e/**", "node_modules/**", ".next/**", "content/**"],
    environment: "node",
  },
});
