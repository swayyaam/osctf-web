import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { SourceRepo } from "../repo";
import { LocalRepo } from "./local";

/**
 * Shallow-clones a ref into a temporary directory and reads that.
 *
 * This exists so `pnpm sync --ref v0.2.4` can build the site from a released tag rather
 * than from whatever happens to be checked out beside it. It is also the proof that
 * `SourceRepo` is a real interface and not a description of one implementation:
 * swapping it in is a single construction site in `cli.ts`, and no extractor changes.
 *
 * The clone is removed by `dispose()`, which the CLI calls in a `finally`.
 */
export class GitRefRepo implements SourceRepo {
  private constructor(
    private readonly inner: LocalRepo,
    private readonly checkout: string,
    readonly ref: string,
  ) {}

  static clone(remote: string, ref: string): GitRefRepo {
    const checkout = mkdtempSync(join(tmpdir(), "osctf-sync-"));
    try {
      execFileSync(
        "git",
        ["clone", "--depth", "1", "--branch", ref, "--quiet", remote, checkout],
        { stdio: ["ignore", "ignore", "pipe"] },
      );
    } catch (cause) {
      rmSync(checkout, { recursive: true, force: true });
      throw new Error(
        `sync: could not clone ${remote} at ref "${ref}". Check the ref exists and is ` +
          `reachable: git ls-remote --tags --heads ${remote}`,
        { cause },
      );
    }
    return new GitRefRepo(LocalRepo.open(checkout), checkout, ref);
  }

  get remote(): string {
    return this.inner.remote;
  }
  get sha(): string {
    return this.inner.sha;
  }
  get tag(): string | null {
    // A shallow clone of a tag does not always describe cleanly; the requested ref is
    // the honest answer, and it is what the operator asked for.
    return this.inner.tag ?? this.ref;
  }
  /** A fresh clone cannot be dirty. Stated here rather than inherited by accident. */
  readonly dirty = false;

  read(path: string): Promise<string> {
    return this.inner.read(path);
  }
  readBytes(path: string): Promise<Uint8Array> {
    return this.inner.readBytes(path);
  }
  exists(path: string): Promise<boolean> {
    return this.inner.exists(path);
  }
  glob(pattern: string): Promise<string[]> {
    return this.inner.glob(pattern);
  }

  dispose(): void {
    rmSync(this.checkout, { recursive: true, force: true });
  }
}
