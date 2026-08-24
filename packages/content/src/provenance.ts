/**
 * Where a page's facts came from, and as of which commit.
 *
 * The platform repo already stamps its exported diagrams with the commit they were
 * generated at ("PNG exported at 92c5755 · source verified at 92c5755"). The site
 * inherits that habit: every generated page carries the commit it was extracted from,
 * so drift is visible in the footer rather than discovered during an event.
 */
export interface SourceProvenance {
  /** Clone URL of the repository the content was extracted from. */
  readonly repo: string;
  /** Full commit SHA. */
  readonly sha: string;
  /** First 7 characters of `sha`, for display. */
  readonly shortSha: string;
  /** The tag at that commit, when there is one. */
  readonly tag: string | null;
  /** ISO 8601 timestamp of the sync run. */
  readonly syncedAt: string;
  /** True when the sync was taken from a working tree with uncommitted changes. */
  readonly dirty: boolean;
}

/** Where one page's facts live in the source repository. */
export interface SourceRef {
  /** Repo-relative path, e.g. `internal/config/config.go`. */
  readonly path: string;
  /** 1-indexed line, when the fact is a specific declaration. */
  readonly line?: number;
}

export function sourceUrl(provenance: SourceProvenance, ref: SourceRef): string {
  const base = provenance.repo.replace(/\.git$/, "");
  const line = ref.line === undefined ? "" : `#L${String(ref.line)}`;
  return `${base}/blob/${provenance.sha}/${ref.path}${line}`;
}
