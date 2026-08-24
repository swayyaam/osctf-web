/**
 * `pnpm sync` — extract the platform's facts into committed artifacts.
 *
 *   pnpm sync --source ../OSCTF        read a local checkout (default)
 *   pnpm sync --ref v0.2.4             shallow-clone a ref and read that
 *   pnpm sync --only config,schema     iterate on one extractor
 *   pnpm sync --allow-dirty            permit an unclean working tree
 *   pnpm sync --check                  report drift, write nothing (used by CI)
 *
 * Three behaviours are deliberate:
 *
 *   - It REFUSES a dirty source tree unless told otherwise. Documentation extracted
 *     from someone's half-finished working copy is documentation nobody can reproduce.
 *   - It runs every extractor before reporting, so one run lists every problem. This
 *     mirrors `internal/config/config.go`, which reports all invalid variables at once.
 *   - Nothing is written unless everything succeeded. A partial write leaves the
 *     content directory in a state no commit corresponds to.
 */
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

import { ExtractorRegistry } from "./registry";
import { GitRefRepo } from "./repos/git-ref";
import { LocalRepo } from "./repos/local";
import { createPipeline } from "./pipeline";
import type { SourceRepo } from "./repo";
import type { ArtifactFile } from "./base";

const DEFAULT_SOURCE = "../OSCTF";
const CONTENT_ROOT = "apps/docs/content";
const PUBLIC_ROOT = "apps/docs/public";
/** Artifacts whose path is served, not imported. Everything else goes to the content root. */
const PUBLIC_PREFIXES = ["diagrams/"];

interface Options {
  source: string;
  ref: string | null;
  remote: string;
  only: string[];
  allowDirty: boolean;
  check: boolean;
}

function parseArgs(argv: readonly string[]): Options {
  const options: Options = {
    source: DEFAULT_SOURCE,
    ref: null,
    remote: "https://github.com/swayyaam/OSCTF",
    only: [],
    allowDirty: false,
    check: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] ?? "";
    const next = (): string => {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith("--")) {
        fail(`${arg} needs a value.`);
      }
      i += 1;
      return value;
    };
    switch (arg) {
      case "--source":
        options.source = next();
        break;
      case "--ref":
        options.ref = next();
        break;
      case "--remote":
        options.remote = next();
        break;
      case "--only":
        options.only = next()
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        break;
      case "--allow-dirty":
        options.allowDirty = true;
        break;
      case "--check":
        options.check = true;
        break;
      case "--":
        break;
      case "--help":
      case "-h":
        process.stdout.write(usage());
        process.exit(0);
        break;
      default:
        if (arg !== "") fail(`unknown option ${arg}.\n\n${usage()}`);
    }
  }
  return options;
}

function usage(): string {
  return `
  pnpm sync [options]

    --source <path>    local checkout to read (default: ${DEFAULT_SOURCE})
    --ref <ref>        shallow-clone this tag or branch instead
    --remote <url>     clone URL used with --ref
    --only <a,b>       run only these extractors
    --allow-dirty      permit reading a working tree with uncommitted changes
    --check            report what would change, write nothing
`;
}

function fail(message: string): never {
  process.stderr.write(`\n  sync: ${message}\n\n`);
  process.exit(1);
}

/** Where an artifact lands: served assets go to public/, everything else to content/. */
function destination(repoRoot: string, file: ArtifactFile): string {
  const root = PUBLIC_PREFIXES.some((p) => file.path.startsWith(p)) ? PUBLIC_ROOT : CONTENT_ROOT;
  return join(repoRoot, root, file.path);
}

async function readIfPresent(path: string): Promise<string | null> {
  try {
    return await readFile(path, "utf8");
  } catch {
    return null;
  }
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  // The command runs from packages/extractors but is typed from the workspace root, so
  // `--source ../OSCTF` must mean a sibling of this repository, not of this package.
  const repoRoot = resolve(process.cwd(), "..", "..");

  let repo: SourceRepo;
  let dispose = (): void => undefined;

  if (options.ref !== null) {
    process.stdout.write(`  sync: cloning ${options.remote} at ${options.ref}\n`);
    const cloned = GitRefRepo.clone(options.remote, options.ref);
    repo = cloned;
    dispose = () => {
      cloned.dispose();
    };
  } else {
    repo = LocalRepo.open(resolve(repoRoot, options.source));
  }

  try {
    if (repo.dirty && !options.allowDirty) {
      fail(
        `the source checkout has uncommitted changes.\n` +
          `    Documentation extracted from a half-finished working copy cannot be reproduced\n` +
          `    from the commit it claims to come from. Commit the changes, or pass --allow-dirty\n` +
          `    if you are deliberately previewing work in progress.`,
      );
    }

    const pipeline = createPipeline();
    const selected = options.only.length > 0 ? options.only.join(", ") : "all";
    process.stdout.write(
      `  sync: ${repo.remote} @ ${repo.sha.slice(0, 7)}${repo.tag !== null ? ` (${repo.tag})` : ""}` +
        `${repo.dirty ? " [DIRTY]" : ""} — running ${selected}\n\n`,
    );

    const results = await pipeline.run(repo, options.only);

    for (const result of results) {
      const mark = result.ok ? "ok  " : "FAIL";
      const count = result.files?.length ?? 0;
      process.stdout.write(
        `  ${mark} ${result.id.padEnd(14)} ${String(result.durationMs).padStart(5)}ms  ` +
          `${result.ok ? `${String(count)} file(s)` : ""}\n`,
      );
    }
    process.stdout.write("\n");

    // Fails with EVERY problem, not the first.
    ExtractorRegistry.assertAllSucceeded(results);

    const provenance = {
      repo: repo.remote,
      sha: repo.sha,
      shortSha: repo.sha.slice(0, 7),
      tag: repo.tag,
      syncedAt: new Date().toISOString(),
      dirty: repo.dirty,
      extractors: results.map((r) => r.id),
    };

    const files: ArtifactFile[] = [
      ...results.flatMap((r) => r.files ?? []),
      // Written last, and only on success: source.json asserts that everything beside
      // it came from this commit, so it must not exist unless that is true.
      { path: "generated/source.json", contents: `${JSON.stringify(provenance, null, 2)}\n` },
    ];

    if (options.check) {
      const changed: string[] = [];
      for (const file of files) {
        const existing = await readIfPresent(destination(repoRoot, file));
        // source.json changes on every run by design; it is not evidence of drift.
        if (file.path === "generated/source.json") continue;
        if (existing !== file.contents) changed.push(file.path);
      }
      if (changed.length > 0) {
        process.stderr.write(
          `  sync --check: ${String(changed.length)} artifact(s) differ from what is committed:\n` +
            changed.map((c) => `    ${c}\n`).join("") +
            `\n  Run: pnpm sync --source ${options.source}\n\n`,
        );
        process.exit(1);
      }
      process.stdout.write(`  sync --check: ${String(files.length - 1)} artifact(s) up to date\n`);
      return;
    }

    // Clear the generated trees first, so a file that stops being produced also stops
    // being served. Only generated paths are touched; authored content is never removed.
    await rm(join(repoRoot, CONTENT_ROOT, "generated"), { recursive: true, force: true });
    await rm(join(repoRoot, PUBLIC_ROOT, "diagrams"), { recursive: true, force: true });

    for (const file of files) {
      const target = destination(repoRoot, file);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, file.contents, "utf8");
    }

    const bytes = files.reduce((sum, f) => sum + Buffer.byteLength(f.contents, "utf8"), 0);
    process.stdout.write(
      `  sync: wrote ${String(files.length)} file(s), ${String(Math.round(bytes / 1024))} KB, ` +
        `from ${repo.sha.slice(0, 7)}\n\n`,
    );
  } finally {
    dispose();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`\n  ${error instanceof Error ? error.message : String(error)}\n\n`);
  process.exit(1);
});
