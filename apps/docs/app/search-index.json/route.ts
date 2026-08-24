import {
  type CorpusPage,
  buildReferenceDocuments,
  buildSearchDocuments,
  readMdxDirectory,
  referenceEntries,
} from "@osctf/agent/node";
import { operationSlug, siteNav, trail } from "@osctf/content";
import { join } from "node:path";

import { assertNavigationResolves } from "@/lib/nav-check";
import { generated } from "@/lib/generated";
import { rootPages, source } from "@/lib/source";

/**
 * The search corpus, built at compile time and served as one static JSON file.
 *
 * It holds three kinds of document: pages, the sections within them, and every row of every
 * generated reference table. That last kind is what lets the palette answer
 * `OSCTF_INSTANCE_TTL` with the row that defines it rather than a page that mentions it.
 *
 * `force-static` matters: it is generated during the build and written to disk, so it costs
 * nothing per request and needs no runtime. The palette fetches it on first `⌘K`.
 */
export const dynamic = "force-static";

/** Where a page sits in the navigation tree, e.g. `Operations`. */
function contextFor(href: string): string {
  const labels = trail(siteNav.nodes, href).map((n) => n.title);
  return labels.length > 1 ? labels.slice(0, -1).join(" › ") : "Docs";
}

export function GET(): Response {
  // Built on every build, so a sidebar entry for a page nobody wrote fails here.
  assertNavigationResolves();

  const read = (dir: string, prefix: string): Map<string, string> =>
    new Map(
      readMdxDirectory(join(process.cwd(), "content", dir)).map((f) => [
        `${prefix}${f.slug}`.replace(/\/$/, ""),
        f.markdown,
      ]),
    );

  const markdown = new Map([...read("docs", "/docs/"), ...read("pages", "/")]);

  const pages: CorpusPage[] = [...source.getPages(), ...rootPages.getPages()].map((page) => ({
    href: page.url,
    title: page.data.title,
    description: page.data.description ?? "",
    context: contextFor(page.url),
    markdown: markdown.get(page.url) ?? "",
  }));

  const documents = [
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

  return Response.json(documents, {
    headers: { "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
