import type { Page, PageRef } from "./page";
import type { SourceProvenance } from "./provenance";

/**
 * Where content comes from is an interface, not an assumption.
 *
 * Two implementations ship: `LocalRepoSource` reads a checkout on disk, `GitRefSource`
 * shallow-clones a ref. A third — reading from a control plane once OSCTF is a hosted
 * product — implements the same three methods and changes nothing downstream. The
 * interface is written as though there will be five.
 */
export interface ContentSource {
  /** Stable identifier, used in logs and error messages. */
  readonly id: string;

  /** Commit-level provenance for everything this source yields. */
  provenance(): Promise<SourceProvenance>;

  /** Every page this source can serve, without reading their bodies. */
  listPages(): Promise<PageRef[]>;

  /** One page, fully loaded. Throws `PageNotFoundError` when the path is unknown. */
  getPage(path: string): Promise<Page>;

  /** A file's bytes, verbatim, by repo-relative path. Used for copied prose and specs. */
  getRaw(path: string): Promise<string>;
}

export class PageNotFoundError extends Error {
  constructor(
    readonly sourceId: string,
    readonly path: string,
  ) {
    super(`${sourceId}: no page at "${path}"`);
    this.name = "PageNotFoundError";
  }
}

export class SourceUnavailableError extends Error {
  constructor(sourceId: string, detail: string, options?: { cause?: unknown }) {
    super(`${sourceId}: ${detail}`, options);
    this.name = "SourceUnavailableError";
  }
}
