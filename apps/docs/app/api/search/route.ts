import { SearchIndex } from "@osctf/agent";

import { searchDocuments } from "@/lib/corpus";
import { RateLimiter, clientKey, rateLimitResponse } from "@/lib/rate-limit";
import { siteUrl } from "@/lib/site";

/**
 * JSON search, for agents that prefer plain HTTP to MCP.
 *
 * The index is built once per instance and reused. It is the same corpus the palette
 * queries — pages, their sections, and every generated reference row — so an answer here
 * and an answer in the browser cannot disagree.
 */
export const runtime = "nodejs";

const limiter = new RateLimiter(60, 1);
let index: Promise<SearchIndex> | null = null;

function getIndex(): Promise<SearchIndex> {
  index ??= SearchIndex.build(searchDocuments());
  return index;
}

export async function GET(request: Request): Promise<Response> {
  const limit = limiter.check(clientKey(request));
  if (!limit.allowed) return rateLimitResponse(limit);

  const url = new URL(request.url);
  const query = url.searchParams.get("q")?.trim() ?? "";
  const count = Math.min(25, Math.max(1, Number(url.searchParams.get("limit") ?? 10) || 10));

  if (query.length < 2) {
    return Response.json(
      {
        error: "query_too_short",
        message: 'Pass ?q= with at least two characters, e.g. ?q=OSCTF_INSTANCE_TTL.',
        docs: `${siteUrl}/for-agents`,
      },
      { status: 400 },
    );
  }

  const hits = await (await getIndex()).query(query, count);

  return Response.json(
    {
      query,
      count: hits.length,
      results: hits.map((hit) => ({
        title: hit.title,
        context: hit.context,
        group: hit.group,
        excerpt: hit.excerpt ?? null,
        url: `${siteUrl}${hit.href}`,
        markdown_url: `${siteUrl}${hit.href.split("#")[0] ?? hit.href}.md`,
      })),
    },
    {
      headers: {
        "cache-control": "public, max-age=0, s-maxage=300, stale-while-revalidate=3600",
        "access-control-allow-origin": "*",
      },
    },
  );
}
