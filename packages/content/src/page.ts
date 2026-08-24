import type { SourceProvenance, SourceRef } from "./provenance";
import type { FeatureStatus } from "./status";

/**
 * How a page is rendered. A renderer is registered per kind, so a new sort of page is a
 * new renderer plus a registry line — never a `switch` in a layout component.
 */
export const PAGE_KINDS = ["prose", "reference-table", "api-operation", "changelog"] as const;
export type PageKind = (typeof PAGE_KINDS)[number];

export interface PageFrontmatter {
  readonly title: string;
  /**
   * The meta description, and the first thing an answer engine sees. Required: a
   * templated-empty description is worse than none because it looks deliberate.
   */
  readonly description: string;
  readonly kind: PageKind;
  readonly status?: FeatureStatus;
  /** Where in the source repository this page's facts live. Drives "Edit on GitHub". */
  readonly source?: SourceRef;
  /** Ordering hint within a navigation section; lower sorts first. */
  readonly order?: number;
}

/** A page identified but not yet loaded. Listing must not require reading every body. */
export interface PageRef {
  /** Site path with a leading slash and no extension, e.g. `/docs/install`. */
  readonly path: string;
  readonly frontmatter: PageFrontmatter;
}

export interface Heading {
  readonly id: string;
  readonly text: string;
  /** 2–4. `h1` is the page title and never appears in a table of contents. */
  readonly depth: 2 | 3 | 4;
}

export interface Page extends PageRef {
  /** The body as markdown — the same bytes the `.md` twin route serves. */
  readonly markdown: string;
  readonly headings: readonly Heading[];
  readonly provenance: SourceProvenance;
}

export function isPageKind(value: string): value is PageKind {
  return (PAGE_KINDS as readonly string[]).includes(value);
}
