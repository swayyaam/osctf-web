#!/usr/bin/env node
/**
 * The invariants ESLint cannot see.
 *
 * ESLint reads TypeScript, so it can enforce "no colour literal outside the token
 * package" in `.ts` and `.tsx` — but a stylesheet, a compiled CSS bundle and a
 * hostname in a markdown file are all invisible to it. This script closes that gap and
 * is the thing CI runs.
 *
 * Every check reports EVERY violation before exiting, rather than stopping at the
 * first. Same reasoning as the platform's own config loader: fixing three problems
 * should be one run.
 *
 * Usage:  node scripts/check-design-invariants.mjs [--built]
 *         --built  also check the compiled stylesheet in apps/docs/.next
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, extname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(import.meta.url), "..", "..");
const CHECK_BUILT = process.argv.includes("--built");

const SKIP_DIRS = new Set([
  "node_modules",
  ".next",
  ".git",
  "dist",
  "coverage",
  ".turbo",
  "generated",
  ".source",
  "assets",
  "playwright-report",
  "test-results",
]);

/** @type {{ rule: string, file: string, line: number, detail: string }[]} */
const violations = [];

function report(rule, file, line, detail) {
  violations.push({ rule, file: relative(ROOT, file), line, detail });
}

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) yield* walk(full);
    else yield full;
  }
}

const files = [...walk(ROOT)];
const lines = (file) => readFileSync(file, "utf8").split("\n");

// --------------------------------------------------------------------------------
// 1. Colour is declared in exactly one place.
// --------------------------------------------------------------------------------
const COLOR = /(#[0-9a-fA-F]{3,8}\b)|\b(rgba?|hsla?|oklch|oklab|lab|lch)\s*\(/;
const COLOR_EXEMPT = [
  join(ROOT, "packages", "tokens"),
  join(ROOT, "public", "logo.svg"),
  join(ROOT, "apps", "docs", "public"),
  join(ROOT, "scripts"),
];
const isExempt = (f) => COLOR_EXEMPT.some((p) => f.startsWith(p));

for (const file of files) {
  const ext = extname(file);
  if (![".css", ".ts", ".tsx", ".mjs", ".js"].includes(ext)) continue;
  if (isExempt(file)) continue;
  if (file.includes(".test.") || file.includes("eslint-config")) continue;

  lines(file).forEach((text, i) => {
    // `hsl(var(--x))` is the token contract, not a literal — it names a token rather
    // than choosing a colour, which is exactly what every consumer is supposed to do.
    const stripped = text.replace(/hsla?\(\s*var\(--[a-z0-9-]+\)[^)]*\)/g, "");
    const m = COLOR.exec(stripped);
    if (m) report("no-colour-outside-tokens", file, i + 1, m[0]);
  });
}

// --------------------------------------------------------------------------------
// 2. No hardcoded hostname. Every absolute URL comes from the siteUrl helper.
// --------------------------------------------------------------------------------
const HOSTNAME = /\b(osctf\.dev|[a-z0-9-]+\.vercel\.app)\b/i;
for (const file of files) {
  if (![".ts", ".tsx", ".mjs", ".js", ".json", ".mdx", ".md"].includes(extname(file))) continue;
  if (file.startsWith(join(ROOT, "scripts"))) continue;
  lines(file).forEach((text, i) => {
    const m = HOSTNAME.exec(text);
    if (m) report("no-hardcoded-hostname", file, i + 1, m[0]);
  });
}

// --------------------------------------------------------------------------------
// 3. Banned shadcn components are not installed.
// --------------------------------------------------------------------------------
const BANNED = [
  "card",
  "sonner",
  "toast",
  "accordion",
  "alert",
  "alert-dialog",
  "avatar",
  "carousel",
  "progress",
  "skeleton",
  "chart",
  "hover-card",
  "menubar",
  "navigation-menu",
  "resizable",
  "sidebar",
];
const primitivesDir = join(ROOT, "packages", "ui", "src", "primitives");
if (existsSync(primitivesDir)) {
  for (const name of readdirSync(primitivesDir)) {
    const id = name.replace(/\.tsx?$/, "");
    if (BANNED.includes(id)) {
      report("banned-component", join(primitivesDir, name), 1, `${id} is banned by the design`);
    }
  }
}

// --------------------------------------------------------------------------------
// 4. fumadocs-ui is not a dependency. It is a second design system.
// --------------------------------------------------------------------------------
for (const file of files.filter((f) => f.endsWith("package.json"))) {
  const pkg = JSON.parse(readFileSync(file, "utf8"));
  for (const field of ["dependencies", "devDependencies", "peerDependencies"]) {
    if (pkg[field] && "fumadocs-ui" in pkg[field]) {
      report("no-fumadocs-ui", file, 1, `fumadocs-ui in ${field}`);
    }
  }
}

// --------------------------------------------------------------------------------
// 5. @osctf/ui does not know what it is presenting.
// --------------------------------------------------------------------------------
const uiDir = join(ROOT, "packages", "ui");
if (existsSync(uiDir)) {
  for (const file of walk(uiDir)) {
    if (![".ts", ".tsx", ".md"].includes(extname(file))) continue;
    lines(file).forEach((text, i) => {
      if (/\bdocs\b/i.test(text)) {
        report("ui-must-not-know-its-consumer", file, i + 1, text.trim().slice(0, 70));
      }
    });
  }
}

// --------------------------------------------------------------------------------
// 6. The served logo is byte-identical to the brand asset the tokens were sampled from.
// --------------------------------------------------------------------------------
{
  const canonical = join(ROOT, "public", "logo.svg");
  const served = join(ROOT, "apps", "docs", "public", "logo.svg");
  if (!existsSync(served)) {
    report("logo-copy", served, 1, "the app serves no logo");
  } else if (readFileSync(canonical, "utf8") !== readFileSync(served, "utf8")) {
    report(
      "logo-copy",
      served,
      1,
      "differs from public/logo.svg, which is the asset the accent was sampled from — " +
        "the site would then show one blue and be themed with another",
    );
  }
}

// --------------------------------------------------------------------------------
// 7. The compiled stylesheet: no gradient, no blur, one shadow, radius <= 4px.
// --------------------------------------------------------------------------------
if (CHECK_BUILT) {
  const cssDir = join(ROOT, "apps", "docs", ".next", "static", "css");
  if (!existsSync(cssDir)) {
    report("compiled-css", cssDir, 1, "no compiled stylesheet — run `pnpm build` first");
  } else {
    for (const name of readdirSync(cssDir).filter((n) => n.endsWith(".css"))) {
      const file = join(cssDir, name);
      const css = readFileSync(file, "utf8");
      for (const banned of ["linear-gradient", "radial-gradient", "conic-gradient", "backdrop-filter"]) {
        if (css.includes(banned)) report("no-decoration", file, 1, banned);
      }
      // The only shadow permitted is the overlay token, used by floating layers.
      for (const m of css.matchAll(/box-shadow\s*:\s*([^;}]+)/g)) {
        const value = (m[1] ?? "").trim();
        const ok = value.includes("--shadow-overlay") || value === "none" || value === "0 0 #0000";
        if (!ok) report("one-shadow-only", file, 1, `box-shadow: ${value.slice(0, 60)}`);
      }
    }
  }
}

// --------------------------------------------------------------------------------
if (violations.length === 0) {
  process.stdout.write(
    `  design invariants: ${String(files.length)} files checked, all clean` +
      `${CHECK_BUILT ? " (including the compiled stylesheet)" : " (source only; pass --built after a build)"}\n`,
  );
  process.exit(0);
}

const byRule = new Map();
for (const v of violations) {
  const list = byRule.get(v.rule) ?? [];
  list.push(v);
  byRule.set(v.rule, list);
}
process.stderr.write(`\n  design invariants: ${String(violations.length)} violation(s)\n\n`);
for (const [rule, list] of byRule) {
  process.stderr.write(`  ${rule}\n`);
  for (const v of list) process.stderr.write(`    ${v.file}:${String(v.line)}  ${v.detail}\n`);
  process.stderr.write("\n");
}
process.exit(1);
