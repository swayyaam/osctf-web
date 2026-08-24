import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { readFile, readdir, stat } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";

import { MissingSourceError, type SourceRepo } from "../repo";

/**
 * A deliberately small glob: `**` matches any depth, `*` matches within one segment.
 *
 * Extraction output must be byte-stable across runs, so the pattern language is kept
 * too simple to have surprising orderings or backtracking. If a pattern here starts
 * needing braces or negation, the extractor is asking the wrong question of the repo.
 */
export function globToRegExp(pattern: string): RegExp {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  const body = escaped
    .split("**/")
    .join("<ANY_DIRS>")
    .split("**")
    .join("<ANY>")
    .split("*")
    .join("[^/]*")
    .split("?")
    .join("[^/]")
    .split("<ANY_DIRS>")
    .join("(?:[^/]+/)*")
    .split("<ANY>")
    .join(".*");
  return new RegExp(`^${body}$`);
}

/**
 * Reads a checkout on disk.
 *
 * This class NEVER writes and never runs a mutating git command. The platform checkout
 * is edited by other people while a sync runs; an implementation that *could* write to
 * it is one that eventually does, so the capability simply is not here.
 *
 * Every path is resolved and then checked to be inside the repository root, so a
 * traversal in an extractor's `sources` list fails loudly rather than quietly reading
 * the operator's home directory.
 */
export class LocalRepo implements SourceRepo {
  readonly remote: string;
  readonly sha: string;
  readonly tag: string | null;
  readonly dirty: boolean;

  private constructor(
    private readonly root: string,
    meta: { remote: string; sha: string; tag: string | null; dirty: boolean },
  ) {
    this.remote = meta.remote;
    this.sha = meta.sha;
    this.tag = meta.tag;
    this.dirty = meta.dirty;
  }

  static open(path: string): LocalRepo {
    const root = resolve(path);
    if (!existsSync(join(root, ".git"))) {
      throw new Error(
        `sync: ${root} is not a git checkout. The sync records the exact commit it read, ` +
          `and a directory with no history cannot supply one.`,
      );
    }
    // stderr is piped, not inherited: `describe --exact-match` writes "no tag exactly
    // matches" to it on every untagged commit, which is the normal case and not news.
    const git = (...args: string[]): string =>
      execFileSync("git", ["-C", root, ...args], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }).trim();

    let remote: string;
    try {
      remote = git("remote", "get-url", "origin");
    } catch {
      throw new Error(
        `sync: ${root} has no 'origin' remote. Every provenance link points at the source ` +
          `repository, and there would be nothing to point at.`,
      );
    }

    let tag: string | null;
    try {
      tag = git("describe", "--tags", "--exact-match");
    } catch {
      tag = null;
    }

    return new LocalRepo(root, {
      remote: remote.replace(/\.git$/, ""),
      sha: git("rev-parse", "HEAD"),
      tag,
      dirty: git("status", "--porcelain").length > 0,
    });
  }

  /** Resolve a repo-relative path, refusing anything that escapes the root. */
  private resolveInside(path: string, requestedBy: string): string {
    if (isAbsolute(path)) {
      throw new MissingSourceError(path, `${requestedBy} (absolute paths are not allowed)`);
    }
    const full = resolve(this.root, path);
    const rel = relative(this.root, full);
    if (rel.startsWith(`..${sep}`) || rel === ".." || isAbsolute(rel)) {
      throw new MissingSourceError(path, `${requestedBy} (path escapes the repository root)`);
    }
    return full;
  }

  async read(path: string): Promise<string> {
    const full = this.resolveInside(path, "read");
    try {
      return await readFile(full, "utf8");
    } catch {
      throw new MissingSourceError(path, "read");
    }
  }

  async readBytes(path: string): Promise<Uint8Array> {
    const full = this.resolveInside(path, "readBytes");
    try {
      return await readFile(full);
    } catch {
      throw new MissingSourceError(path, "readBytes");
    }
  }

  async exists(path: string): Promise<boolean> {
    try {
      await stat(this.resolveInside(path, "exists"));
      return true;
    } catch {
      return false;
    }
  }

  async glob(pattern: string): Promise<string[]> {
    const re = globToRegExp(pattern);
    const out: string[] = [];
    const walk = async (dir: string): Promise<void> => {
      let entries;
      try {
        entries = await readdir(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        if (entry.name === ".git" || entry.name === "node_modules") continue;
        const full = join(dir, entry.name);
        if (entry.isDirectory()) await walk(full);
        else {
          const rel = relative(this.root, full).split(sep).join("/");
          if (re.test(rel)) out.push(rel);
        }
      }
    };
    await walk(this.root);
    return out.sort();
  }

  /** Synchronous read, for the few call sites that build a report rather than an artifact. */
  readSync(path: string): string {
    try {
      return readFileSync(this.resolveInside(path, "readSync"), "utf8");
    } catch {
      throw new MissingSourceError(path, "readSync");
    }
  }
}
