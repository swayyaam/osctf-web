/**
 * One class per MCP tool. Adding a tool is one file plus its registration; the route
 * handler enumerates the registry and has no knowledge of any individual tool.
 *
 * Tools are read-only and unauthenticated by construction — there is no mutation surface
 * to authorise. That is a property of the type rather than a convention: `execute` receives
 * arguments and returns content, and is handed no writable capability at all.
 */
export interface McpToolResult {
  /** Markdown, because the consumer is a language model, not a browser. */
  readonly text: string;
  /** Set when the tool could not answer, so the model can say so rather than invent. */
  readonly isError?: boolean;
}

export interface McpTool<Args> {
  readonly id: string;
  /** One sentence. This is what the model reads to decide whether to call it. */
  readonly description: string;
  /** JSON Schema for `Args`, published in the tool listing. */
  readonly inputSchema: Readonly<Record<string, unknown>>;
  /** Narrow the unvalidated arguments, or throw with a message the model can act on. */
  parse(input: unknown): Args;
  execute(args: Args): Promise<McpToolResult>;
}

/**
 * A tool with its argument type erased, which is what a registry can actually hold.
 *
 * `McpTool<Args>` is invariant in `Args` — `parse` produces it and `execute` consumes it —
 * so a heterogeneous list of them has no common supertype. Erasing at the boundary is the
 * honest fix; casting each one into a lie about its argument type is not.
 *
 * It is also the right place for error handling: `call` turns a thrown validation error
 * into a result the model can read, so no tool has to remember to do that itself.
 */
export interface AnyMcpTool {
  readonly id: string;
  readonly description: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
  call(input: unknown): Promise<McpToolResult>;
}

export function eraseTool<Args>(tool: McpTool<Args>): AnyMcpTool {
  return {
    id: tool.id,
    description: tool.description,
    inputSchema: tool.inputSchema,
    call: async (input: unknown): Promise<McpToolResult> => {
      let args: Args;
      try {
        args = tool.parse(input);
      } catch (cause) {
        return {
          text: `${tool.id}: ${cause instanceof Error ? cause.message : String(cause)}`,
          isError: true,
        };
      }
      try {
        return await tool.execute(args);
      } catch (cause) {
        // A tool that throws must still say something the model can act on, rather than
        // surfacing as a transport error the model cannot distinguish from being offline.
        return {
          text:
            `${tool.id} failed: ${cause instanceof Error ? cause.message : String(cause)}. ` +
            `This is a fault in the documentation server, not in your request.`,
          isError: true,
        };
      }
    },
  };
}
