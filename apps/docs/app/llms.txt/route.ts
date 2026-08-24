import { buildLlmsTxt } from "@osctf/agent";

import { agentProvenance, llmsPages } from "@/lib/corpus";
import { siteUrl } from "@/lib/site";

/**
 * The curated index, in the llms.txt convention.
 *
 * Generated from the same content source the site renders, so it cannot fall out of sync
 * with the pages. Static, so it costs nothing to serve.
 */
export const dynamic = "force-static";

export function GET(): Response {
  const body = buildLlmsTxt(llmsPages(), { siteUrl, ...agentProvenance });

  return new Response(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
