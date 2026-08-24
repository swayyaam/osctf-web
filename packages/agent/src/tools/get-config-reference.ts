import type { McpTool, McpToolResult } from "../tool";
import { type ToolContext, asArgs, optionalString } from "./context";

interface Args {
  readonly filter: string | undefined;
}

/**
 * Every environment variable, with its default, type, constraints and doc comment.
 *
 * This is the tool most likely to be the whole answer to a question, so it returns the
 * doc comment in full rather than a first sentence — several of those comments are the
 * only written record of an operational hazard, and truncating them here would be exactly
 * the loss the extraction pipeline exists to prevent.
 */
export class GetConfigReferenceTool implements McpTool<Args> {
  readonly id = "get_config_reference";
  readonly description =
    "Look up OSCTF environment variables: type, default, validation constraints and the " +
    "documentation comment from the source. Optionally filter by substring. Answers " +
    "questions like 'what is the default instance TTL and how do I change it'.";
  readonly inputSchema = {
    type: "object",
    properties: {
      filter: {
        type: "string",
        description:
          'Case-insensitive substring, matched against name and documentation. e.g. "INSTANCE", ' +
          '"plugin", "isolation". Omit for every variable.',
      },
    },
    additionalProperties: false,
  } as const;

  constructor(private readonly ctx: ToolContext) {}

  parse(input: unknown): Args {
    return { filter: optionalString(asArgs(input), "filter") };
  }

  execute(args: Args): Promise<McpToolResult> {
    const needle = args.filter?.toLowerCase();
    const matching = needle
      ? this.ctx.config.filter(
          (v) => v.name.toLowerCase().includes(needle) || v.doc.toLowerCase().includes(needle),
        )
      : this.ctx.config;

    if (matching.length === 0) {
      return Promise.resolve({
        text:
          `No configuration variable matches "${args.filter ?? ""}". ` +
          `There are ${String(this.ctx.config.length)} in total; call this tool with no filter ` +
          `to see them, or read ${this.ctx.siteUrl}/docs/configuration.md.`,
        isError: true,
      });
    }

    const body = matching
      .map((v) =>
        [
          `## ${v.name}`,
          `Type: ${v.type}`,
          `Default: ${v.required ? "required — the platform refuses to boot without it" : (v.default ?? "none")}`,
          v.constraints.length > 0 ? `Constraints: ${v.constraints.join(" · ")}` : null,
          v.doc.trim() === "" ? null : `\n${v.doc}`,
        ]
          .filter((line) => line !== null)
          .join("\n"),
      )
      .join("\n\n");

    return Promise.resolve({
      text:
        `${String(matching.length)} of ${String(this.ctx.config.length)} variables` +
        `${args.filter === undefined ? "" : ` matching "${args.filter}"`}. ` +
        `Set these in the .env file beside docker-compose.yml.\n\n${body}\n\n` +
        `Full reference: ${this.ctx.siteUrl}/docs/configuration.md`,
    });
  }
}
