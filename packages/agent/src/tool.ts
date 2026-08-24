import { Registry } from "@osctf/registry";

/**
 * One class per MCP tool. Adding a tool is one file plus its registration; the route
 * handler enumerates the registry and has no knowledge of any individual tool.
 *
 * Tools are read-only and unauthenticated by construction — there is no mutation
 * surface to authorise. That is a property of the type, not a convention: `execute`
 * receives arguments and returns content, and is handed no writable capability at all.
 */
export interface McpToolResult {
  /** Markdown, because the consumer is a language model, not a browser. */
  readonly text: string;
  /** Set when the tool could not answer, so the model can say so rather than invent. */
  readonly isError?: boolean;
}

export interface McpTool<Args = unknown> {
  readonly id: string;
  /** One sentence. This is what the model reads to decide whether to call it. */
  readonly description: string;
  /** JSON Schema for `Args`, published in the tool listing. */
  readonly inputSchema: Readonly<Record<string, unknown>>;
  /** Narrow the unvalidated arguments, or throw with a message the model can act on. */
  parse(input: unknown): Args;
  execute(args: Args): Promise<McpToolResult>;
}

export function createToolRegistry(): Registry<McpTool<never>> {
  return new Registry<McpTool<never>>("mcp-tool");
}
