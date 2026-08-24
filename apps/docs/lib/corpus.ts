import {
  type CorpusPage,
  buildReferenceDocuments,
  buildSearchDocuments,
  readMdxDirectory,
  referenceEntries,
} from "@osctf/agent/node";
import type { LlmsPage, SearchDocument } from "@osctf/agent";
import { operationSlug, siteNav, trail } from "@osctf/content";
import { join } from "node:path";

import { generated, provenance } from "@/lib/generated";
import { rootPages, source } from "@/lib/source";

/**
 * The one place the site assembles "every page, with its markdown".
 *
 * Search, `/llms.txt`, `/llms-full.txt`, the `.md` twins and every MCP tool read from
 * here. Assembling it in each of them would guarantee that they eventually disagree about
 * what exists — which is precisely the failure an agent has no way to notice.
 */

export interface SitePage {
  /** Site path with a leading slash, no extension. */
  readonly path: string;
  readonly title: string;
  readonly description: string;
  /** Navigation section, e.g. `Operations`. */
  readonly section: string;
  /** The page's own MDX, frontmatter included. */
  readonly markdown: string;
  /** Repo-relative path in the platform these facts came from. */
  readonly sourceFile?: string;
}

/** Where a page sits in the navigation tree. */
function sectionFor(href: string): string {
  const labels = trail(siteNav.nodes, href).map((n) => n.title);
  return labels.length > 1 ? (labels[0] ?? "Documentation") : "Documentation";
}

let cached: SitePage[] | null = null;

/**
 * Every page the site serves, in READING ORDER.
 *
 * Reading order rather than alphabetical: `/llms-full.txt` is a document somebody pastes
 * whole, and a document that opens with the API reference and ends with the introduction
 * is a worse document than the same pages in the order a person would read them.
 */
export function sitePages(): SitePage[] {
  if (cached) return cached;

  const markdown = new Map<string, string>([
    ...readMdxDirectory(join(process.cwd(), "content", "docs")).map(
      (f) => [`/docs/${f.slug}`.replace(/\/$/, ""), f.markdown] as const,
    ),
    ...readMdxDirectory(join(process.cwd(), "content", "pages")).map(
      (f) => [`/${f.slug}`, f.markdown] as const,
    ),
  ]);

  const all = [...source.getPages(), ...rootPages.getPages()].map((page) => ({
    path: page.url,
    title: page.data.title,
    description: page.data.description ?? "",
    section: sectionFor(page.url),
    markdown: markdown.get(page.url) ?? "",
    ...(page.data.sourceFile === undefined ? {} : { sourceFile: page.data.sourceFile }),
  }));

  // The navigation tree is the reading order; anything not in it goes after, in a stable
  // order, so a page nobody linked is still served rather than silently dropped.
  const order = new Map([...walkOrder()].map((href, i) => [href, i]));
  cached = all.sort(
    (a, b) =>
      (order.get(a.path) ?? Number.MAX_SAFE_INTEGER) -
        (order.get(b.path) ?? Number.MAX_SAFE_INTEGER) || a.path.localeCompare(b.path),
  );
  return cached;
}

function* walkOrder(): Generator<string> {
  const walk = function* (nodes: typeof siteNav.nodes): Generator<string> {
    for (const node of nodes) {
      if (node.kind === "link") yield node.href;
      else yield* walk(node.children);
    }
  };
  yield "/";
  yield "/docs";
  yield* walk(siteNav.nodes);
}

/** One page by site path, tolerating a `.md` suffix and a missing leading slash. */
export function findPage(path: string): SitePage | null {
  const normalised = `/${path.replace(/\.md$/, "").replace(/^\/+/, "").replace(/\/+$/, "")}`;
  return sitePages().find((p) => p.path === normalised) ?? null;
}

/** The pages, in the shape `/llms.txt` and `/llms-full.txt` want. */
export function llmsPages(): LlmsPage[] {
  return sitePages().map((page) => ({
    path: page.path,
    title: page.title,
    description: page.description,
    section: page.section,
    markdown: page.markdown,
    ...(page.sourceFile === undefined ? {} : { sourceFile: page.sourceFile }),
  }));
}

/** Pages, their sections, and every generated reference row. */
export function searchDocuments(): SearchDocument[] {
  const pages: CorpusPage[] = sitePages().map((page) => ({
    href: page.path,
    title: page.title,
    description: page.description,
    context: page.section,
    markdown: page.markdown,
  }));

  return [
    ...buildSearchDocuments(pages),
    ...buildReferenceDocuments(
      referenceEntries(
        {
          config: generated.config,
          metrics: generated.metrics,
          openapi: generated.openapi,
          invariants: generated.invariants,
        },
        operationSlug,
      ),
    ),
  ];
}

/**
 * Provenance in the shape every agent surface wants.
 *
 * Carries both `shortSha` and `shortCommit` because the tool context and the document
 * builders each named it differently, and reshaping it at every call site is how one of
 * them eventually gets the wrong commit.
 */
export const agentProvenance = {
  repo: provenance.repo,
  commit: provenance.sha,
  shortSha: provenance.shortSha,
  shortCommit: provenance.shortSha,
  syncedAt: provenance.syncedAt.slice(0, 10),
} as const;
