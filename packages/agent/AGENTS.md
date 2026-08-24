# @osctf/agent

## Owns
Everything an agent consumes rather than a browser: `/llms.txt`, `/llms-full.txt`, the
`.md` twin of every page, the Orama search index, and the MCP tool registry.

## Must never import
React, Next.js, or anything in `apps/`. The route handlers in `apps/docs` are thin
adapters over this package; the logic that decides what an agent is told lives here so
it can be tested without a server.

## How to add the next thing
**An MCP tool is one new file** implementing `McpTool` plus one `register()` call. The
route handler enumerates the registry — it must never grow a branch per tool.

Two constraints on any tool you add:

- **Read-only.** `execute` is handed arguments and returns text. There is no writable
  capability to pass it, and there should never be one; a docs endpoint that can mutate
  is an endpoint that needs auth, rate limits and an audit trail.
- **Answer or say you cannot.** Return `isError: true` rather than an empty success. A
  model handed an empty string will fill the gap itself, and the whole point of this
  surface is that it does not have to guess.
