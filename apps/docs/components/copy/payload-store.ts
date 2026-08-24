"use client";

/**
 * Where the current page's copy payloads live, so the `.` key, the page control and the
 * command palette all copy the same bytes.
 *
 * A module-scoped store rather than a fetch or a context. A fetch would make `.` wait on
 * the network for something the server already rendered; a second implementation in the
 * palette would be a second chance to disagree with the page. The palette is a separate
 * lazily-loaded chunk, and a shared module is shared across chunks.
 */
export interface PagePayloads {
  /** The page as markdown with a provenance header, for pasting into an AI. */
  readonly page: string;
  /** Where this page's facts live in the platform repository. */
  readonly sourceUrl: string | null;
  /** Canonical URL, for the "copy link" actions. */
  readonly url: string;
}

let current: PagePayloads | null = null;

export function setPagePayloads(payloads: PagePayloads): void {
  current = payloads;
}

export function getPagePayloads(): PagePayloads | null {
  return current;
}
