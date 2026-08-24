import type { McpTool, McpToolResult } from "../tool";
import { type ToolContext, asArgs, optionalString } from "./context";

interface Args {
  readonly path: string | undefined;
  readonly method: string | undefined;
}

/**
 * Endpoint details from the OpenAPI document the server itself is generated from.
 *
 * With no arguments it returns a compact index rather than every operation in full: fifty-four
 * expanded endpoints is most of a context window spent on something the model did not ask for.
 */
export class GetApiReferenceTool implements McpTool<Args> {
  readonly id = "get_api_reference";
  readonly description =
    "Look up OSCTF HTTP API endpoints: parameters, responses, authentication and deprecation. " +
    "Filter by path substring and/or method. With no arguments, returns a compact index of " +
    "every operation.";
  readonly inputSchema = {
    type: "object",
    properties: {
      path: {
        type: "string",
        description: 'Path substring, e.g. "challenges" or "/api/v1/teams".',
      },
      method: { type: "string", description: 'HTTP method, e.g. "POST". Case-insensitive.' },
    },
    additionalProperties: false,
  } as const;

  constructor(private readonly ctx: ToolContext) {}

  parse(input: unknown): Args {
    const args = asArgs(input);
    return {
      path: optionalString(args, "path"),
      method: optionalString(args, "method")?.toUpperCase(),
    };
  }

  execute(args: Args): Promise<McpToolResult> {
    const matching = this.ctx.operations.filter(
      (op) =>
        (args.path === undefined || op.path.toLowerCase().includes(args.path.toLowerCase())) &&
        (args.method === undefined || op.method === args.method),
    );

    if (matching.length === 0) {
      return Promise.resolve({
        text:
          `No operation matches${args.method === undefined ? "" : ` method ${args.method}`}` +
          `${args.path === undefined ? "" : ` path "${args.path}"`}. ` +
          `The API has ${String(this.ctx.operations.length)} operations; call this tool with no ` +
          `arguments for the index, or read ${this.ctx.siteUrl}/api.md.`,
        isError: true,
      });
    }

    // No filter means "show me the surface", which is an index rather than a dump.
    if (args.path === undefined && args.method === undefined) {
      const index = matching
        .map((op) => `${op.method.padEnd(6)} ${op.path}${op.deprecated ? "  [deprecated]" : ""} — ${op.summary}`)
        .join("\n");
      return Promise.resolve({
        text:
          `${String(matching.length)} operations. Call again with a path or method for full ` +
          `detail.\n\n${index}\n\nFull reference: ${this.ctx.siteUrl}/api.md`,
      });
    }

    const body = matching
      .map((op) =>
        [
          `## ${op.method} ${op.path}${op.deprecated ? "  [DEPRECATED]" : ""}`,
          op.summary,
          op.description === "" ? null : op.description,
          `Auth: ${op.security.length > 0 ? op.security.join(", ") : "none"}`,
          op.parameters.length === 0
            ? null
            : `Parameters:\n${op.parameters
                .map(
                  (p) =>
                    `  ${p.name} (${p.in}${p.required ? ", required" : ""})` +
                    (p.description === "" ? "" : ` — ${p.description}`),
                )
                .join("\n")}`,
          `Responses:\n${op.responses.map((r) => `  ${r.status} — ${r.description}`).join("\n")}`,
        ]
          .filter((line) => line !== null)
          .join("\n"),
      )
      .join("\n\n");

    return Promise.resolve({ text: `${String(matching.length)} operation(s).\n\n${body}` });
  }
}
