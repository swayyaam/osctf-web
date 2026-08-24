/**
 * @osctf/agent — the machine-readable surface: `/llms.txt`, `/llms-full.txt`, the
 * markdown twin of every page, the static search index, and the MCP tools.
 *
 * The platform's seventh principle is "AI-native". A site that is merely crawlable does
 * not satisfy it; this package is what makes the documentation consumable by an agent
 * without scraping HTML.
 */
export { type AnyMcpTool, type McpTool, type McpToolResult, eraseTool } from "./tool";
export {
  type ToolConfigVariable,
  type ToolContext,
  type ToolOperation,
  type ToolPage,
  ToolInputError,
  createToolRegistry,
} from "./tools/index";

export {
  type LlmsContext,
  type LlmsPage,
  approximateTokens,
  buildLlmsFullTxt,
  buildLlmsTxt,
} from "./llms";

export {
  type TwinContext,
  type TwinInput,
  buildCopyPayload,
  buildMarkdownTwin,
  buildMcpConfig,
} from "./markdown-twin";
export { type SearchDocument, type SearchHit, SearchIndex } from "./search";
export {
  type CorpusPage,
  type ReferenceArtifacts,
  type ReferenceEntry,
  buildReferenceDocuments,
  buildSearchDocuments,
  toPlainText,
} from "./markdown";
