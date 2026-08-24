import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

import base from "./index.js";
import { osctfPlugin } from "./rules/index.js";

/**
 * React surfaces add the hooks rules and the call-site retheme ban.
 *
 * `no-classname-on-primitives` is off inside packages/ui: that package is where the
 * variants live, so it is the one place a primitive's classes are legitimately written.
 */
export const react = tseslint.config(
  ...base,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: { globals: { ...globals.browser } },
    plugins: { "react-hooks": reactHooks, osctf: osctfPlugin },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "osctf/no-classname-on-primitives": "error",
    },
  },
  {
    files: ["packages/ui/**/*.{ts,tsx}", "src/**/*.{ts,tsx}"],
    rules: { "osctf/no-classname-on-primitives": "off" },
  },
);

export default react;
