import { buildMcpConfig } from "@osctf/agent";

import { siteUrl } from "@/lib/site";
import { CopyButton } from "./copy-button";

/**
 * The MCP configuration, in both forms people paste.
 *
 * Both are built from the one `siteUrl` helper, so moving to a custom domain changes what
 * these say without changing any code — and there is no hostname literal anywhere in this
 * component to go stale.
 */
export function McpConfig(): React.JSX.Element {
  const config = buildMcpConfig(siteUrl);

  return (
    <div className="not-prose my-6 space-y-6">
      <div>
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          Claude Code, one line
        </p>
        <pre className="mt-2 overflow-x-auto rounded-md border border-border bg-muted p-3 text-xs">
          <code>{config.cli}</code>
        </pre>
        <div className="mt-2">
          <CopyButton payload={config.cli} label="Copy command" />
        </div>
      </div>

      <div>
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          Any MCP client, as JSON
        </p>
        <pre className="mt-2 overflow-x-auto rounded-md border border-border bg-muted p-3 text-xs">
          <code>{config.json.trimEnd()}</code>
        </pre>
        <div className="mt-2">
          <CopyButton payload={config.json} label="Copy MCP config" />
        </div>
      </div>
    </div>
  );
}
