import {
  type AnyOrama,
  type Results,
  create,
  insertMultiple,
  search as oramaSearch,
} from "@orama/orama";

/**
 * One indexed thing. A page, a section within a page, or later a configuration variable,
 * an endpoint or a metric — the shape is deliberately uniform so the palette renders all
 * of them the same way and gains nothing per new kind.
 */
export interface SearchDocument {
  readonly id: string;
  readonly title: string;
  /** Where it sits, e.g. `Operations › Monitoring`. Shown beside the title. */
  readonly context: string;
  /** Body text, already stripped of markup. Searched, never displayed whole. */
  readonly body: string;
  readonly href: string;
  /** Grouping label in the palette: `Pages`, `Sections`, `Configuration`, `API`, `Metrics`. */
  readonly group: string;
  /** Higher sorts first among equally-good matches; a page outranks its own sections. */
  readonly weight: number;
}

/** At or above this weight a document is a whole page rather than a section of one. */
const PAGE_WEIGHT = 100;

const SCHEMA = {
  id: "string",
  title: "string",
  context: "string",
  body: "string",
  href: "string",
  group: "string",
  weight: "number",
} as const;

export interface SearchHit extends SearchDocument {
  /** A line from the body containing a query term, trimmed for display. */
  readonly excerpt?: string;
}

/**
 * The client-side index.
 *
 * Orama is built at compile time into a plain JSON document list and queried in the
 * browser, so search costs nothing per query and depends on no external service. The
 * index and Orama itself are both loaded on first `⌘K`, never on a content page — which
 * is what keeps a page that nobody searches from paying for search.
 */
export class SearchIndex {
  /**
   * `AnyOrama` rather than the schema-derived instance type: Orama infers the document
   * shape through several layers of conditional types, and asking TypeScript to resolve
   * that through a `search()` call exceeds its instantiation depth. The schema is still
   * checked where the index is created; erasing it here costs nothing, because every
   * document that goes in and comes out is typed as `SearchDocument` at the boundary.
   */
  private constructor(
    private readonly db: AnyOrama,
    private readonly documents: readonly SearchDocument[],
  ) {}

  static async build(documents: readonly SearchDocument[]): Promise<SearchIndex> {
    const db = create({
      schema: SCHEMA,
      components: {
        tokenizer: {
          // Identifiers are the point: someone types `OSCTF_INSTANCE_TTL` or
          // `osctf_ws_connections`, and a tokenizer that splits on `_` turns both into
          // noise. Stemming would do the same to `readyz`.
          stemming: false,
          stopWords: [],
        },
      },
    });
    await insertMultiple(db, documents as SearchDocument[]);
    return new SearchIndex(db, documents);
  }

  async query(term: string, limit = 12): Promise<SearchHit[]> {
    const trimmed = term.trim();
    if (trimmed.length < 2) return [];

    // EXACT FIRST, fuzzy only as a fallback.
    //
    // Orama's `tolerance` is an edit distance, and on this corpus it does not merely add
    // near-misses — it SUPPRESSES the exact hit. `OSCTF_INSTANCE_TTL` appears in four
    // documents and returns four results with no tolerance and zero with `tolerance: 1`.
    // Since most searches here are for an identifier somebody is reading off the screen,
    // exact has to win; typo forgiveness is what happens when exact finds nothing.
    const run = async (tolerance: number): Promise<SearchDocument[]> => {
      const found: Results<SearchDocument> = await oramaSearch(this.db, {
        term: trimmed,
        limit: limit * 4,
        // Title and context are what a reader is usually aiming at; the body is how they
        // find the page whose title they cannot remember.
        boost: { title: 4, context: 2, body: 1 },
        ...(tolerance > 0 ? { tolerance } : {}),
      });
      return found.hits.map((hit) => hit.document);
    };

    const exact = await run(0);
    const ranked = exact.length > 0 ? exact : await run(1);
    const pages = ranked.filter((d) => d.weight >= PAGE_WEIGHT);
    const sections = ranked.filter((d) => d.weight < PAGE_WEIGHT);

    const pageShare = Math.min(pages.length, Math.ceil(limit / 3));
    const selected = [...pages.slice(0, pageShare), ...sections].slice(0, limit);

    return selected.map((doc) => ({ ...doc, ...(excerpt(doc.body, trimmed, doc.title) ?? {}) }));
  }

  get size(): number {
    return this.documents.length;
  }
}

/**
 * The first body line containing a query term, trimmed to something a row can hold.
 *
 * Lines that merely repeat the row's own title are skipped — a section's body starts with
 * its heading, so the naive answer showed every result twice.
 */
function excerpt(body: string, term: string, title: string): { excerpt: string } | null {
  const needles = term.toLowerCase().split(/\s+/).filter(Boolean);
  const heading = title.trim().toLowerCase();
  for (const line of body.split("\n")) {
    const lower = line.toLowerCase();
    if (lower.trim() === heading) continue;
    if (needles.some((n) => lower.includes(n))) {
      const clean = line.trim().replace(/\s+/g, " ");
      if (clean.length > 0) {
        return { excerpt: clean.length > 140 ? `${clean.slice(0, 137)}…` : clean };
      }
    }
  }
  return null;
}
