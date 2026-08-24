/**
 * @osctf/agent — the machine-readable surface: `/llms.txt`, `/llms-full.txt`, the
 * markdown twin of every page, the static search index, and the MCP tools.
 *
 * The platform's seventh principle is "AI-native". A site that is merely crawlable does
 * not satisfy it; this package is what makes the documentation consumable by an agent
 * without scraping HTML.
 */
export { type McpTool, type McpToolResult, createToolRegistry } from "./tool";
export { type SearchDocument, type SearchHit, SearchIndex } from "./search";
