import { buildMarkdownTwin } from "../markdown-twin";
import type { McpTool, McpToolResult } from "../tool";
import { type ToolContext, asArgs, requiredString } from "./context";

interface Args {
  readonly path: string;
}

/**
 * One page, in full, as markdown with provenance frontmatter.
 *
 * A path that misses lists the pages that exist rather than returning nothing. A model
 * handed an empty result will guess a path; a model handed the real list will pick one.
 */
export class GetPageTool implements McpTool<Args> {
  readonly id = "get_page";
  readonly description =
    "Fetch one documentation page as markdown, with frontmatter recording its canonical " +
    "URL, the source file it was generated from, and the commit. Use search_docs first if " +
    "you do not know the path.";
  readonly inputSchema = {
    type: "object",
    properties: {
      path: {
        type: "string",
        description: 'Site path, e.g. "/docs/install" or "docs/install". A .md suffix is fine.',
      },
    },
    required: ["path"],
    additionalProperties: false,
  } as const;

  constructor(private readonly ctx: ToolContext) {}

  parse(input: unknown): Args {
    return { path: requiredString(asArgs(input), "path") };
  }

  execute(args: Args): Promise<McpToolResult> {
    const normalised = `/${args.path.replace(/\.md$/, "").replace(/^\/+/, "").replace(/\/+$/, "")}`;
    const page = this.ctx.page(normalised);

    if (!page) {
      const known = this.ctx
        .pages()
        .map((p) => `  ${p.path} — ${p.title}`)
        .join("\n");
      return Promise.resolve({
        text: `No page at "${normalised}". These exist:\n\n${known}`,
        isError: true,
      });
    }

    return Promise.resolve({
      text: buildMarkdownTwin(page, {
        siteUrl: this.ctx.siteUrl,
        repo: this.ctx.provenance.repo,
        commit: this.ctx.provenance.shortSha,
        shortCommit: this.ctx.provenance.shortSha,
        syncedAt: this.ctx.provenance.syncedAt,
      }),
    });
  }
}
