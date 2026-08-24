/**
 * The read side of the source repository. Extractors are handed one of these and can
 * do exactly three things with it: read a file, list files, and ask what commit they
 * are looking at.
 *
 * The narrowness is the point. `/Users/.../OSCTF` is edited by other people while this
 * runs, and an extractor that could write to it is an extractor that eventually does.
 */
export interface SourceRepo {
  /** Clone URL, for provenance and "Edit on GitHub" links. */
  readonly remote: string;
  /** Full commit SHA the extraction is reading. */
  readonly sha: string;
  /** Tag at that commit, when there is one. */
  readonly tag: string | null;
  /** True when read from a working tree with uncommitted changes. */
  readonly dirty: boolean;

  /** File contents by repo-relative path. Throws `MissingSourceError` when absent. */
  read(path: string): Promise<string>;
  /** Raw bytes, for assets. */
  readBytes(path: string): Promise<Uint8Array>;
  /** Whether a repo-relative path exists. */
  exists(path: string): Promise<boolean>;
  /** Repo-relative paths matching a glob, sorted, so extraction output is stable. */
  glob(pattern: string): Promise<string[]>;
}

export class MissingSourceError extends Error {
  constructor(
    readonly path: string,
    readonly requestedBy: string,
  ) {
    super(
      `${requestedBy}: ${path} does not exist in the source repository. ` +
        `A reference page built from a file that is not there would render empty, which is worse ` +
        `than a failed build — fix the path or remove the extractor.`,
    );
    this.name = "MissingSourceError";
  }
}
