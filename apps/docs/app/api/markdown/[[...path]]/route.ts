import { buildMarkdownTwin } from "@osctf/agent";

import { agentProvenance, findPage, sitePages } from "@/lib/corpus";
import { siteUrl } from "@/lib/site";

/**
 * The markdown twin of every page.
 *
 * Reached as `/docs/install.md` through a rewrite, and by sending `Accept: text/markdown`
 * to the HTML route through the middleware. Prerendered rather than computed per request:
 * these are content, and content on this site is static.
 */
export const dynamic = "force-static";

export function generateStaticParams(): { path: string[] }[] {
  return sitePages().map((page) => ({
    // "/" has no segments, and an empty array is how the optional catch-all spells that.
    path: page.path.split("/").filter(Boolean),
  }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path?: string[] }> },
): Promise<Response> {
  const path = `/${((await params).path ?? []).join("/")}`;
  const page = findPage(path);

  if (!page) {
    const known = sitePages()
      .map((p) => `${p.path}.md`)
      .join("\n");
    return new Response(`No page at ${path}.\n\nAvailable:\n${known}\n`, {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  const body = buildMarkdownTwin(page, { siteUrl, ...agentProvenance });

  return new Response(body, {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
      // The HTML page is canonical; this is the same content in another representation.
      link: `<${siteUrl}${page.path}>; rel="canonical"`,
    },
  });
}
