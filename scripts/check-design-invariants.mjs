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
import { gzipSync } from "node:zlib";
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
  // The brand asset itself, in each place it is served from. Its colour IS the palette.
  join(ROOT, "public", "logo.svg"),
  join(ROOT, "apps", "docs", "public"),
  join(ROOT, "apps", "docs", "app", "icon.svg"),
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
  for (const served of [
    join(ROOT, "apps", "docs", "public", "logo.svg"),
    // The favicon. Next serves app/icon.svg as the tab icon, and a tab icon in a different
    // blue from the page is the same drift as any other second palette.
    join(ROOT, "apps", "docs", "app", "icon.svg"),
  ]) {
    if (!existsSync(served)) {
      report("logo-copy", served, 1, "missing — the app should serve this copy of the logo");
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

      // A `transition-property` list NAMES properties; it does not apply them. Tailwind's
      // bare `transition` utility lists a dozen, including backdrop-filter and box-shadow,
      // and it gets emitted because `transition-colors` and `outline-ring` decompose into
      // `transition` and `ring` candidates during extraction. Neither utility is used in
      // any markup, and neither paints anything. Matching on the property NAME reported
      // those as violations, which trained the check to be ignored — so it now looks at
      // declarations that would actually draw.
      const painting = css.replace(/transition-property:[^;}]*/g, "");

      for (const [property, pattern] of [
        ["gradient", /(linear|radial|conic)-gradient\s*\(/g],
        ["backdrop blur", /backdrop-filter\s*:\s*(?!none)[^;}]+/g],
        ["blur", /(?<!backdrop-)filter\s*:\s*[^;}]*blur\s*\(/g],
      ]) {
        for (const m of painting.matchAll(pattern)) {
          report("no-decoration", file, 1, `${property}: ${m[0].slice(0, 60)}`);
        }
      }

      // The only shadow this design has is --shadow-overlay, on floating layers.
      //
      // Tailwind composes shadows through --tw-* custom properties, so a bare
      // `box-shadow: var(--tw-inset-shadow), …` chain paints NOTHING until one of those
      // variables is set to a real value. What matters is therefore whether anything sets
      // one — which is what the second loop checks.
      for (const m of painting.matchAll(/box-shadow\s*:\s*([^;}]+)/g)) {
        const value = (m[1] ?? "").trim();
        const composed = value.replace(/var\(--tw-[a-z-]+\)/g, "").replace(/[\s,]/g, "");
        const ok =
          value === "none" ||
          value === "0 0 #0000" ||
          value.includes("--overlay-shadow") ||
          composed === "";
        if (!ok) report("one-shadow-only", file, 1, `box-shadow: ${value.slice(0, 70)}`);
      }

      for (const m of painting.matchAll(/(--tw-(?:inset-)?shadow)\s*:\s*([^;}]+)/g)) {
        const value = (m[2] ?? "").trim();
        // `0 0 #0000` is Tailwind's "unset" sentinel for the composition chain.
        if (value !== "0 0 #0000" && !value.includes("--overlay-shadow")) {
          report(
            "one-shadow-only",
            file,
            1,
            `${m[1] ?? ""} is set to a real shadow (${value.slice(0, 50)}) — something in the ` +
              `markup draws one`,
          );
        }
      }
    }
  }
}

// --------------------------------------------------------------------------------
// 8. The first load of a content page carries no palette, no overlay library, no search.
//
//    The framework floor is Next's own client runtime, which no amount of discipline
//    removes; what IS controllable is everything above it. This asserts two things:
//    that the app's own JavaScript stays small, and that the heavy interactive surfaces
//    stay in chunks nothing preloads.
// --------------------------------------------------------------------------------
if (CHECK_BUILT) {
  const next = join(ROOT, "apps", "docs", ".next");
  const manifestPath = join(next, "app-build-manifest.json");

  if (!existsSync(manifestPath)) {
    report("bundle", manifestPath, 1, "no app build manifest — run `pnpm build` first");
  } else {
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    const DEFERRED = ["@radix-ui", "cmdk", "orama", "CommandPrimitive"];
    /** Next's own runtime, measured once so the app's share can be reported separately. */
    const FRAMEWORK_KB = 103;
    const APP_BUDGET_KB = 30;

    for (const [route, files] of Object.entries(manifest.pages)) {
      const js = files.filter((f) => f.endsWith(".js") && existsSync(join(next, f)));
      let bytes = 0;

      for (const file of js) {
        const source = readFileSync(join(next, file));
        bytes += gzipSync(source, { level: 9 }).length;
        const text = source.toString("utf8").toLowerCase();
        for (const marker of DEFERRED) {
          if (text.includes(marker.toLowerCase())) {
            report(
              "deferred-must-stay-deferred",
              join(next, file),
              1,
              `${marker} is in the first load of ${route}. Import it through its own entry ` +
                `point and reach it with a runtime import(), never through the package barrel.`,
            );
          }
        }
      }

      const appKb = Math.max(0, bytes / 1024 - FRAMEWORK_KB);
      if (appKb > APP_BUDGET_KB) {
        report(
          "js-budget",
          manifestPath,
          1,
          `${route} ships ${appKb.toFixed(1)} KB of application JavaScript (gzip), over the ` +
            `${String(APP_BUDGET_KB)} KB budget. Total first load ${(bytes / 1024).toFixed(1)} KB.`,
        );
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
