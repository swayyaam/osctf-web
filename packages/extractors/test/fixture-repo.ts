import { readFile, readdir, stat } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { MissingSourceError, type SourceRepo } from "../src/repo";
import { globToRegExp } from "../src/repos/local";

const HERE = dirname(fileURLToPath(import.meta.url));
export const FIXTURE_ROOT = join(HERE, "fixtures", "repo");

/**
 * A third `SourceRepo`, over a plain committed directory.
 *
 * The extractor tests must not read `/Users/.../OSCTF`: that checkout is edited by
 * other people, so a test that depends on it fails for reasons unrelated to this
 * repository, and passes for reasons unrelated to it too.
 *
 * It also happens to be the cheapest proof that `SourceRepo` is a real interface rather
 * than a description of `LocalRepo` — nothing in any extractor changed to accommodate a
 * source with no git history at all.
 */
export class FixtureRepo implements SourceRepo {
  readonly remote = "https://github.com/swayyaam/OSCTF";
  readonly sha = "0000000000000000000000000000000000000000";
  readonly tag = "v0.0.0-fixture";
  readonly dirty = false;

  constructor(private readonly root: string = FIXTURE_ROOT) {}

  private inside(path: string, by: string): string {
    const full = resolve(this.root, path);
    const rel = relative(this.root, full);
    if (rel.startsWith(`..${sep}`) || rel === "..") throw new MissingSourceError(path, by);
    return full;
  }

  async read(path: string): Promise<string> {
    try {
      return await readFile(this.inside(path, "read"), "utf8");
    } catch {
      throw new MissingSourceError(path, "read");
    }
  }

  async readBytes(path: string): Promise<Uint8Array> {
    try {
      return await readFile(this.inside(path, "readBytes"));
    } catch {
      throw new MissingSourceError(path, "readBytes");
    }
  }

  async exists(path: string): Promise<boolean> {
    try {
      await stat(this.inside(path, "exists"));
      return true;
    } catch {
      return false;
    }
  }

  async glob(pattern: string): Promise<string[]> {
    const re = globToRegExp(pattern);
    const out: string[] = [];
    const walk = async (dir: string): Promise<void> => {
      for (const entry of await readdir(dir, { withFileTypes: true })) {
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
}
