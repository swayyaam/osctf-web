import { Registry } from "@osctf/registry";

import { type AnyMcpTool, eraseTool } from "../tool";
import type { ToolContext } from "./context";
import { GetApiReferenceTool } from "./get-api-reference";
import { GetConfigReferenceTool } from "./get-config-reference";
import { GetPageTool } from "./get-page";
import { GetSetupInstructionsTool } from "./get-setup-instructions";
import { SearchDocsTool } from "./search-docs";

/**
 * The MCP tool registry.
 *
 * Adding a tool is ONE new file implementing `McpTool` plus one line here. The route
 * handler enumerates whatever this returns and has no branch per tool — which is what makes
 * the number of tools a detail rather than a design decision.
 *
 * Ordered by how often a session needs them: search first, because an agent that does not
 * know the corpus should start there.
 */
export function createToolRegistry(ctx: ToolContext): Registry<AnyMcpTool> {
  return new Registry<AnyMcpTool>("mcp-tool").registerAll([
    eraseTool(new SearchDocsTool(ctx)),
    eraseTool(new GetPageTool(ctx)),
    eraseTool(new GetConfigReferenceTool(ctx)),
    eraseTool(new GetApiReferenceTool(ctx)),
    eraseTool(new GetSetupInstructionsTool(ctx)),
  ]);
}

export {
  type ToolConfigVariable,
  type ToolContext,
  type ToolOperation,
  type ToolPage,
  ToolInputError,
} from "./context";
export { GetApiReferenceTool } from "./get-api-reference";
export { GetConfigReferenceTool } from "./get-config-reference";
export { GetPageTool } from "./get-page";
export { GetSetupInstructionsTool } from "./get-setup-instructions";
export { SearchDocsTool } from "./search-docs";
