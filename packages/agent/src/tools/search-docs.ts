import type { McpTool, McpToolResult } from "../tool";
import { type ToolContext, asArgs, optionalNumber, requiredString } from "./context";

interface Args {
  readonly query: string;
  readonly limit: number;
}

/**
 * Ranked excerpts with URLs.
 *
 * Returns the `.md` URL rather than the HTML one: an agent that follows a result wants the
 * page, not the page's chrome, and the markdown twin is the same content without it.
 */
export class SearchDocsTool implements McpTool<Args> {
  readonly id = "search_docs";
  readonly description =
    "Search the OSCTF documentation. Returns ranked results with a title, where it sits, a " +
    "matching excerpt, and a URL. Use this first when you do not already know which page " +
    "answers the question.";
  readonly inputSchema = {
    type: "object",
    properties: {
      query: {
        type: "string",
        description:
          "What to search for. Exact identifiers work well — OSCTF_INSTANCE_TTL, " +
          "osctf_ws_connections, a path like /challenges/{slug}/submit.",
      },
      limit: { type: "number", description: "Maximum results, 1–25. Defaults to 8." },
    },
    required: ["query"],
    additionalProperties: false,
  } as const;

  constructor(private readonly ctx: ToolContext) {}

  parse(input: unknown): Args {
    const args = asArgs(input);
    const limit = optionalNumber(args, "limit") ?? 8;
    return { query: requiredString(args, "query"), limit: Math.min(25, Math.max(1, limit)) };
  }

  async execute(args: Args): Promise<McpToolResult> {
    const hits = await this.ctx.search(args.query, args.limit);

    if (hits.length === 0) {
      return {
        text:
          `No results for "${args.query}".\n\n` +
          `The corpus covers installing, authoring challenges, running an event, the ` +
          `architecture, plugins, operations and security. Try a broader term, or read ` +
          `${this.ctx.siteUrl}/llms.txt for the full index.`,
        isError: true,
      };
    }

    const body = hits
      .map((hit) => {
        const url = `${this.ctx.siteUrl}${hit.href.split("#")[0] ?? hit.href}.md`;
        return [
          `## ${hit.title}`,
          `${hit.group} · ${hit.context}`,
          hit.excerpt === undefined ? null : `> ${hit.excerpt}`,
          `${this.ctx.siteUrl}${hit.href} — markdown: ${url}`,
        ]
          .filter((line) => line !== null)
          .join("\n");
      })
      .join("\n\n");

    return { text: `${String(hits.length)} result(s) for "${args.query}".\n\n${body}` };
  }
}
