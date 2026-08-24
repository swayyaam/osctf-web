/**
 * Samples the brand colour out of the logo and writes the two generated artifacts:
 *
 *   src/generated/brand.json   the sampled colour + provenance
 *   tokens.css                 every custom property the site declares
 *
 * Both are committed. A palette change is then a reviewable diff rather than
 * something that happens differently on someone else's machine.
 *
 * It refuses to guess. If the logo contains more than one non-neutral fill, it exits
 * non-zero and lists them, because picking one would be inventing a fact.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { parseHex, rgbToHsl, hslToHex } from "../src/color";
import { renderTokensCss } from "../src/css";

const here = dirname(fileURLToPath(import.meta.url));
const pkgRoot = join(here, "..");
const repoRoot = join(pkgRoot, "..", "..");

/** The provided brand asset. It lives at the repo root because it belongs to no single app. */
const LOGO = join(repoRoot, "public", "logo.svg");

const NEUTRAL = new Set(["#ffffff", "#fff", "#000000", "#000", "none", "transparent"]);

function fail(message: string): never {
  process.stderr.write(`\n  tokens: ${message}\n\n`);
  process.exit(1);
}

function sampleBrand(svgPath: string): { hex: string; candidates: string[] } {
  let svg: string;
  try {
    svg = readFileSync(svgPath, "utf8");
  } catch {
    return fail(`cannot read the brand asset at ${relative(repoRoot, svgPath)}`);
  }

  const fills = [...svg.matchAll(/(?:fill|stroke|stop-color)\s*=\s*"([^"]+)"/g)].map((m) =>
    (m[1] ?? "").trim().toLowerCase(),
  );
  const candidates = [...new Set(fills.filter((f) => f.startsWith("#") && !NEUTRAL.has(f)))];
  const [only, ...extra] = candidates;

  if (only === undefined) {
    return fail(
      `${relative(repoRoot, svgPath)} contains no non-neutral fill — there is no brand colour to sample.`,
    );
  }
  if (extra.length > 0) {
    return fail(
      `${relative(repoRoot, svgPath)} contains ${String(candidates.length)} non-neutral fills ` +
        `(${candidates.join(", ")}). Which one is the brand is a decision, not a guess — ` +
        `reduce the asset to one accent or name the colour explicitly here.`,
    );
  }
  return { hex: only, candidates };
}

const { hex, candidates } = sampleBrand(LOGO);
const base = rgbToHsl(parseHex(hex));
const logoRel = relative(repoRoot, LOGO);

const brandJson = {
  file: logoRel,
  hex: hslToHex(base),
  candidates,
};

mkdirSync(join(pkgRoot, "src", "generated"), { recursive: true });
writeFileSync(
  join(pkgRoot, "src", "generated", "brand.json"),
  `${JSON.stringify(brandJson, null, 2)}\n`,
  "utf8",
);

const provenance = `Accent sampled from ${logoRel} (${brandJson.hex} = hsl(${String(base.h)} ${String(base.s)}% ${String(base.l)}%)).`;
writeFileSync(join(pkgRoot, "tokens.css"), renderTokensCss(base, provenance), "utf8");

process.stdout.write(
  `  tokens: sampled ${brandJson.hex} from ${logoRel} → src/generated/brand.json, tokens.css\n`,
);
