import { buildLlmsFullTxt } from "@osctf/agent";

import { agentProvenance, llmsPages } from "@/lib/corpus";
import { siteUrl } from "@/lib/site";

/**
 * The entire corpus as one plain-text document, in reading order, with page boundaries
 * marked and its own approximate token count in the header — so an agent can decide
 * whether it can afford the rest before reading it.
 */
export const dynamic = "force-static";

export function GET(): Response {
  const body = buildLlmsFullTxt(llmsPages(), { siteUrl, ...agentProvenance });

  return new Response(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
