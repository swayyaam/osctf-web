import type { SourceRepo } from "./repo";

/**
 * One class per generated artifact. Adding a reference page to the site is a new
 * subclass, one registry line, and one route — nothing else changes.
 *
 * `validate` is separate from `extract` on purpose. Extraction can succeed and still
 * produce nonsense (a config parse that found zero variables because a struct tag
 * changed shape), and the failure mode of a silently-empty reference page is a docs
 * site that quietly lies. `validate` throws; the registry collects the throw.
 */
export abstract class Extractor<T> {
  /** Stable id. Appears in the registry, in failure reports, and in `--only` filters. */
  abstract readonly id: string;

  /** Human-readable name for the sync log. */
  abstract readonly name: string;

  /** Repo-relative paths this extractor reads. Documented so the CI drift guard can watch them. */
  abstract readonly sources: readonly string[];

  /** Artifact path relative to the content root, e.g. `generated/config.json`. */
  abstract readonly output: string;

  abstract extract(repo: SourceRepo): Promise<T>;

  /**
   * Throw with a message an operator can act on. "0 variables extracted" is a failure;
   * so is "a variable has no default and no `required` marker".
   */
  abstract validate(result: T): void;

  /** How the artifact is written. JSON by default; override for YAML or binary assets. */
  serialise(result: T): string {
    return `${JSON.stringify(result, null, 2)}\n`;
  }

  /**
   * The files this extractor produces, relative to the content root.
   *
   * Most extractors write one artifact and never touch this. Copying prose and
   * rendering diagrams produce many files, so the unit the registry writes is a LIST —
   * rather than each of those extractors reaching for the filesystem itself, which
   * would put write access in eight places instead of one.
   */
  files(result: T): ArtifactFile[] {
    return [{ path: this.output, contents: this.serialise(result) }];
  }
}

/** One file an extractor produced. */
export interface ArtifactFile {
  /** Path relative to the content root, e.g. `generated/config.json`. */
  readonly path: string;
  readonly contents: string;
}

/** One extractor's outcome, as reported by the registry. */
export interface ExtractionResult {
  readonly id: string;
  readonly output: string;
  readonly ok: boolean;
  readonly error?: Error;
  readonly files?: readonly ArtifactFile[];
  /** Wall-clock milliseconds, for the sync log. */
  readonly durationMs: number;
}
