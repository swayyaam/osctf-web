import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

import { osctfPlugin } from "./rules/index.js";

/**
 * The import boundary. A package may reach another package only through its public
 * `index.ts`; nothing may reach across the workspace with a relative path.
 *
 * This is the rule that makes the module structure real rather than decorative — a
 * convention nobody enforces is a convention that has already been broken somewhere.
 */
export const boundaryRules = {
  "no-restricted-imports": [
    "error",
    {
      patterns: [
        {
          group: ["@osctf/*/src", "@osctf/*/src/**", "@osctf/*/dist", "@osctf/*/dist/**"],
          message:
            "Deep import into another package's internals. Import its public entry point " +
            "(`@osctf/<pkg>`) instead — if what you need is not exported, export it there.",
        },
        {
          group: ["**/../packages/**", "**/../../packages/**", "**/../apps/**", "**/../../apps/**"],
          message:
            "Relative import across a workspace boundary. Depend on the package by name " +
            "(`@osctf/<pkg>`) and add it to this package's dependencies.",
        },
      ],
    },
  ],
};

/** Shared base: TypeScript strict-type-checked, the boundary rule, and the colour rule. */
export const base = tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "**/.next/**",
      "**/node_modules/**",
      "**/coverage/**",
      "**/src/generated/**",
      "**/content/generated/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      globals: { ...globals.node, ...globals.es2023 },
      parserOptions: { projectService: true, tsconfigRootDir: process.cwd() },
    },
    plugins: { osctf: osctfPlugin },
    rules: {
      ...boundaryRules,
      "osctf/no-color-literals": "error",
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      // The extractors deliberately narrow `unknown` from parsed YAML/JSON by hand.
      "@typescript-eslint/restrict-template-expressions": [
        "error",
        { allowNumber: true, allowBoolean: true },
      ],
    },
  },
  {
    // Config and script files sit outside every tsconfig project, so type-aware rules
    // cannot run on them. Lint them syntactically rather than excluding them entirely.
    files: ["**/*.{js,mjs,cjs}"],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    files: ["**/*.config.{js,mjs,ts}", "**/scripts/**", "**/*.test.ts", "**/*.test.tsx"],
    rules: { "osctf/no-color-literals": "off" },
  },
);

export default base;
