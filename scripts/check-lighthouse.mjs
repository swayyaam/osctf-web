#!/usr/bin/env node
/**
 * Lighthouse, as a pass/fail gate rather than a number somebody reads once.
 *
 * The four category scores must be 100 on a landing page and on the heaviest reference
 * page, because both are what the design claims. Failing the build is the only way a
 * performance budget survives contact with a year of changes.
 *
 * Usage: node scripts/check-lighthouse.mjs [baseUrl]
 */
import { execFileSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.argv[2] ?? "http://127.0.0.1:3210";

/** The pages whose scores are a promise: the front door, and the densest thing on the site. */
const PAGES = ["/", "/docs/configuration", "/docs/install", "/api"];

const MINIMUM = { performance: 100, accessibility: 100, "best-practices": 100, seo: 100 };

const failures = [];

for (const page of PAGES) {
  const out = join(tmpdir(), `lh-${page.replace(/\W/g, "_")}.json`);
  try {
    execFileSync(
      "npx",
      [
        "--yes",
        "lighthouse@12",
        `${BASE}${page}`,
        "--quiet",
        "--chrome-flags=--headless=new --no-sandbox",
        "--preset=desktop",
        "--output=json",
        `--output-path=${out}`,
      ],
      { stdio: ["ignore", "ignore", "inherit"] },
    );
  } catch (cause) {
    failures.push(`${page}: lighthouse did not complete (${String(cause)})`);
    continue;
  }

  const report = JSON.parse(readFileSync(out, "utf8"));
  rmSync(out, { force: true });

  const scores = Object.fromEntries(
    Object.entries(report.categories).map(([id, c]) => [id, Math.round(c.score * 100)]),
  );
  const line = Object.entries(scores)
    .map(([id, score]) => `${id}=${String(score)}`)
    .join(" ");
  process.stdout.write(`  ${page.padEnd(22)} ${line}\n`);

  for (const [id, minimum] of Object.entries(MINIMUM)) {
    if ((scores[id] ?? 0) < minimum) {
      const audits = Object.values(report.audits)
        .filter((a) => a.score !== null && a.score < 1 && a.title)
        .map((a) => a.title)
        .slice(0, 4);
      failures.push(
        `${page}: ${id} scored ${String(scores[id])}, below ${String(minimum)}. ` +
          `Failing audits include: ${audits.join("; ")}`,
      );
    }
  }
}

if (failures.length > 0) {
  process.stderr.write(`\n  lighthouse: ${String(failures.length)} failure(s)\n\n`);
  for (const f of failures) process.stderr.write(`    ${f}\n`);
  process.stderr.write("\n");
  process.exit(1);
}

process.stdout.write(`\n  lighthouse: ${String(PAGES.length)} pages at 100 across all four categories\n`);
