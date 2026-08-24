import { siteUrl } from "@/lib/site";
import { CopyButton } from "./copy-button";

/**
 * A shell snippet with the site's own URL substituted in, and a copy control.
 *
 * A fenced code block cannot interpolate anything, so a command containing this site's
 * address would have to be typed — and would be wrong the moment the domain changed.
 * `{{SITE}}` is resolved here from the one domain helper, which is also why there is no
 * hostname anywhere in the content files.
 */
export function Snippet({ command, label = "Copy" }: { command: string; label?: string }): React.JSX.Element {
  const resolved = command.replaceAll("{{SITE}}", siteUrl);

  return (
    <div className="not-prose my-4">
      <pre className="overflow-x-auto rounded-md border border-border bg-muted p-3 text-xs">
        <code>{resolved}</code>
      </pre>
      <div className="mt-2">
        <CopyButton payload={resolved} label={label} />
      </div>
    </div>
  );
}
