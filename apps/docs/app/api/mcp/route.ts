import { SearchIndex, createToolRegistry } from "@osctf/agent";
import type { ToolContext } from "@osctf/agent";
import { fromJsonSchema } from "@modelcontextprotocol/server";
import { createMcpHandler } from "mcp-handler";

import { agentProvenance, findPage, searchDocuments, sitePages } from "@/lib/corpus";
import { generated } from "@/lib/generated";
import { RateLimiter, clientKey, rateLimitResponse } from "@/lib/rate-limit";
import { siteUrl } from "@/lib/site";

/**
 * The remote MCP server: point an agent at this URL and it can search the documentation,
 * read a page, look up a configuration variable or an endpoint, and get install
 * instructions for a given host.
 *
 * Read-only and unauthenticated, and those two facts are connected. `ToolContext` exposes
 * no writable capability at all, so there is nothing to authorise — not a decision that was
 * skipped, but a property of what these tools can do.
 */
export const runtime = "nodejs";

/**
 * Generous, and per instance.
 *
 * An MCP session makes several calls in a row — search, then read, then look something up —
 * so a tight limit would break normal use. See `lib/rate-limit.ts` for what this does and
 * does not guarantee.
 */
const limiter = new RateLimiter(120, 2);

let index: Promise<SearchIndex> | null = null;
function getIndex(): Promise<SearchIndex> {
  index ??= SearchIndex.build(searchDocuments());
  return index;
}

/** Built once per instance; every field is read from the committed sync artifacts. */
const context: ToolContext = {
  siteUrl,
  search: async (query, limit) => (await getIndex()).query(query, limit),
  page: (path) => findPage(path),
  pages: () => sitePages().map((p) => ({ path: p.path, title: p.title })),
  config: generated.config.variables,
  operations: generated.openapi.operations,
  metrics: generated.metrics.metrics,
  setupPrompts: generated.setupPrompt.prompts,
  provenance: agentProvenance,
};

const handler = createMcpHandler(
  (server) => {
    // The registry decides what exists; this loop knows nothing about any individual tool,
    // which is what makes adding one a single file plus a single registration.
    for (const tool of createToolRegistry(context).all()) {
      server.registerTool(
        tool.id,
        {
          description: tool.description,
          // Tools declare portable JSON Schema rather than a Zod schema, so the agent
          // package depends on no validation library. The SDK converts at the boundary.
          inputSchema: fromJsonSchema(tool.inputSchema),
        },
        async (args: unknown) => {
          const result = await tool.call(args);
          return {
            content: [{ type: "text" as const, text: result.text }],
            ...(result.isError === true ? { isError: true } : {}),
          };
        },
      );
    }
  },
  {
    // The version is the synced commit, so a client can tell which corpus it is talking to.
    serverInfo: { name: "osctf-docs", version: agentProvenance.shortSha },
  },
);

/** Rate limiting wraps the handler rather than living inside it, so every verb is covered. */
async function guarded(request: Request): Promise<Response> {
  const limit = limiter.check(clientKey(request));
  if (!limit.allowed) return rateLimitResponse(limit);
  return handler(request);
}

export { guarded as GET, guarded as POST, guarded as DELETE };
