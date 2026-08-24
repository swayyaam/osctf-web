import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

import type { SearchDocument } from "./search";

/**
 * Turns a directory of MDX into the search corpus.
 *
 * This is node-only — it reads the filesystem — and is therefore exported from
 * `@osctf/agent/node` rather than the package's main entry, which stays safe to import
 * into a browser bundle. Keeping the two apart is what lets the palette load `SearchIndex`
 * on the client without dragging `node:fs` in behind it.
 */

export interface CorpusPage {
  /** Site path, e.g. `/docs/install`. */
  readonly href: string;
  readonly title: string;
  readonly description: string;
  /** Where the page sits in the tree, e.g. `Operations`. */
  readonly context: string;
  readonly markdown: string;
}

export interface Heading {
  readonly id: string;
  readonly text: string;
  readonly depth: number;
}

/**
 * Strip MDX to prose, keeping the words a reader would search for.
 *
 * Two things are subtler than they look.
 *
 * **Code fences go entirely.** A page that ranks highly because it contains a long Go
 * snippet is worse than one that does not.
 *
 * **JSX attribute VALUES are kept.** A component call like
 * `<Fact variable="OSCTF_INSTANCE_TTL" />` renders an identifier a reader will absolutely
 * type into the palette, and dropping the whole tag made every such identifier unfindable
 * — the page said `OSCTF_INSTANCE_TTL` on screen and the index had never seen the string.
 * Quoted values are pulled out before the tags are removed.
 */
export function toPlainText(markdown: string): string {
  const keepAttributeValues = (tag: string): string => {
    const values = [...tag.matchAll(/=\s*"([^"]*)"/g)].map((m) => m[1] ?? "");
    return values.length > 0 ? ` ${values.join(" ")} ` : " ";
  };

  return markdown
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[A-Za-z][^>]*\/>/g, keepAttributeValues)
    .replace(/<[A-Za-z][^>]*>/g, keepAttributeValues)
    .replace(/<\/[A-Za-z][^>]*>/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*[#>]+\s*/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    // Only asterisk emphasis is stripped. A blanket `_` strip turns OSCTF_INSTANCE_TTL
    // into OSCTFINSTANCETTL and osctf_ws_connections into one unsearchable word — which
    // is most of what anyone actually types into the palette on this site. Underscore
    // emphasis is not used in this content, and would not be worth this cost if it were.
    .replace(/\*\*|\*/g, "")
    .replace(/\|/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** GitHub-compatible heading slug, matching what the renderer emits for anchors. */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
}

export function extractHeadings(markdown: string): Heading[] {
  const body = markdown.replace(/^---\n[\s\S]*?\n---\n/, "").replace(/```[\s\S]*?```/g, "");
  return [...body.matchAll(/^(#{2,4})\s+(.+)$/gm)].map((m) => {
    const text = (m[2] ?? "").replace(/`/g, "").trim();
    return { id: slugify(text), text, depth: (m[1] ?? "##").length };
  });
}

/** The prose under one heading, so a section is scored on its own text. */
function sectionBody(markdown: string, heading: Heading): string {
  const plain = toPlainText(markdown);
  const at = plain.indexOf(heading.text);
  if (at === -1) return heading.text;
  return plain.slice(at, at + 1400);
}

/**
 * Pages and their sections, as one flat corpus.
 *
 * Sections are indexed separately so a search can land on the heading that answers the
 * question rather than at the top of a page that mentions it once. A page outranks its own
 * sections through `weight`, so the page still wins when the query matches both.
 */
export function buildSearchDocuments(pages: readonly CorpusPage[]): SearchDocument[] {
  const documents: SearchDocument[] = [];

  for (const page of pages) {
    documents.push({
      id: `page:${page.href}`,
      title: page.title,
      context: page.context,
      body: `${page.description}\n${toPlainText(page.markdown)}`,
      href: page.href,
      group: "Pages",
      weight: 100,
    });

    for (const heading of extractHeadings(page.markdown)) {
      documents.push({
        id: `section:${page.href}#${heading.id}`,
        title: heading.text,
        context: page.title,
        body: sectionBody(page.markdown, heading),
        href: `${page.href}#${heading.id}`,
        group: "Sections",
        weight: 50,
      });
    }
  }

  return documents;
}

/** Every `.mdx` under a directory, as repo-relative paths mapped to their slugs. */
export function readMdxDirectory(root: string): { slug: string; markdown: string }[] {
  const out: { slug: string; markdown: string }[] = [];
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) {
        walk(full);
        continue;
      }
      if (!name.endsWith(".mdx")) continue;
      const slug = relative(root, full)
        .split(sep)
        .join("/")
        .replace(/\.mdx$/, "")
        .replace(/\/index$/, "");
      out.push({ slug, markdown: readFileSync(full, "utf8") });
    }
  };
  walk(root);
  return out.sort((a, b) => a.slug.localeCompare(b.slug));
}

/**
 * A row from a generated reference page — a configuration variable, an endpoint, a metric,
 * an invariant.
 *
 * These are indexed as first-class documents rather than only as page text, because the
 * useful answer to "OSCTF_INSTANCE_TTL" is that row, not the page containing it. The shape
 * is structural on purpose: this package describes what it needs and never imports the
 * extractors, so the two can move independently.
 */
export interface ReferenceEntry {
  readonly id: string;
  readonly title: string;
  readonly context: string;
  readonly body: string;
  readonly href: string;
  readonly group: string;
}

/**
 * Reference rows outrank pages.
 *
 * Somebody typing an exact identifier is looking at it on a screen and wants the row that
 * defines it; the page that mentions it is the second-best answer, not the first.
 */
const REFERENCE_WEIGHT = 120;

export function buildReferenceDocuments(
  entries: readonly ReferenceEntry[],
): SearchDocument[] {
  return entries.map((entry) => ({
    id: entry.id,
    title: entry.title,
    context: entry.context,
    body: entry.body,
    href: entry.href,
    group: entry.group,
    weight: REFERENCE_WEIGHT,
  }));
}

/** Shapes the reference-row builders need. Structural, so nothing is imported. */
export interface ReferenceArtifacts {
  readonly config: {
    readonly variables: readonly {
      name: string;
      type: string;
      default: string | null;
      required: boolean;
      doc: string;
      constraints: readonly string[];
    }[];
  };
  readonly metrics: {
    readonly metrics: readonly { name: string; kind: string; help: string; labels: readonly string[] }[];
  };
  readonly openapi: {
    readonly operations: readonly {
      path: string;
      method: string;
      summary: string;
      description: string;
      operationId: string | null;
      tags: readonly string[];
    }[];
  };
  readonly invariants: {
    readonly invariants: readonly { title: string; slug: string; body: string; pinnedBy: readonly string[] }[];
  };
}

/**
 * Every reference row the palette can jump to.
 *
 * Hrefs point at the row anchor, which is the identifier itself, so selecting a result
 * lands on the highlighted row rather than at the top of a sixty-row table.
 */
export function referenceEntries(
  artifacts: ReferenceArtifacts,
  slugFor: (method: string, path: string) => string,
): ReferenceEntry[] {
  const entries: ReferenceEntry[] = [];

  for (const v of artifacts.config.variables) {
    entries.push({
      id: `config:${v.name}`,
      title: v.name,
      context: `${v.type}${v.required ? " · required" : v.default === null ? "" : ` · ${v.default}`}`,
      body: `${v.name} ${v.type} ${v.default ?? ""} ${v.doc} ${v.constraints.join(" ")}`,
      href: `/docs/configuration#${v.name}`,
      group: "Configuration",
    });
  }

  for (const m of artifacts.metrics.metrics) {
    entries.push({
      id: `metric:${m.name}`,
      title: m.name,
      context: `${m.kind}${m.labels.length > 0 ? ` · ${m.labels.join(", ")}` : ""}`,
      body: `${m.name} ${m.kind} ${m.labels.join(" ")} ${m.help}`,
      href: `/docs/operations/monitoring#${m.name}`,
      group: "Metrics",
    });
  }

  for (const op of artifacts.openapi.operations) {
    entries.push({
      id: `api:${op.method} ${op.path}`,
      title: `${op.method} ${op.path}`,
      context: op.tags[0] ?? "API",
      body: `${op.method} ${op.path} ${op.summary} ${op.description} ${op.operationId ?? ""}`,
      href: `/api#${slugFor(op.method, op.path)}`,
      group: "API",
    });
  }

  for (const invariant of artifacts.invariants.invariants) {
    entries.push({
      id: `invariant:${invariant.slug}`,
      title: invariant.title,
      context: invariant.pinnedBy[0] ?? "Invariant",
      body: `${invariant.title} ${invariant.body} ${invariant.pinnedBy.join(" ")}`,
      href: `/docs/security/invariants#${invariant.slug}`,
      group: "Invariants",
    });
  }

  return entries;
}
