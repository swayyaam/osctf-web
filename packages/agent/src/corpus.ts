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
