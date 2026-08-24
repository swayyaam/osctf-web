/**
 * The sitemap and robots payloads.
 *
 * Both allow AI crawlers explicitly rather than by omission. The point of this site is to
 * be cited: a documentation site that blocks the crawlers most likely to answer a question
 * about it has misunderstood what it is for.
 */

export interface SitemapEntry {
  /** Site path with a leading slash. */
  readonly path: string;
  /** ISO date. */
  readonly lastModified: string;
  readonly priority: number;
  readonly changeFrequency: "daily" | "weekly" | "monthly";
}

/**
 * Priority by depth, with the entry points highest.
 *
 * Not a ranking signal any crawler is obliged to honour, but it is the honest ordering: the
 * landing page and the introduction are where somebody deciding whether to use this should
 * land, and a plugin lifecycle page is not.
 */
export function priorityFor(path: string): number {
  if (path === "/") return 1;
  if (["/docs", "/docs/introduction", "/docs/quickstart", "/docs/install"].includes(path)) return 0.9;
  if (["/api", "/changelog", "/for-agents", "/roadmap"].includes(path)) return 0.8;
  return path.split("/").filter(Boolean).length >= 3 ? 0.5 : 0.6;
}

/**
 * Generated pages change whenever the platform does; hand-written prose does not.
 *
 * A crawler told everything changes daily learns nothing from the field.
 */
export function changeFrequencyFor(generated: boolean): SitemapEntry["changeFrequency"] {
  return generated ? "weekly" : "monthly";
}

/** Crawlers named explicitly so their access is a decision on the record, not an accident. */
export const AI_CRAWLERS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "Claude-User",
  "Claude-SearchBot",
  "anthropic-ai",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
  "cohere-ai",
  "Meta-ExternalAgent",
] as const;

export interface RobotsPayload {
  readonly rules: { userAgent: string | string[]; allow: string | string[]; disallow?: string[] }[];
  readonly sitemap: string;
  readonly host: string;
}

export function buildRobots(siteUrl: string): RobotsPayload {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // The MCP endpoint is a JSON-RPC transport, not a document. Crawling it yields
        // nothing and costs both sides a request.
        disallow: ["/api/mcp"],
      },
      { userAgent: [...AI_CRAWLERS], allow: "/" },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
