import { type InlineToken, parseBlocks } from "@osctf/content";

import { provenance } from "@/lib/generated";
import { project } from "@/lib/site";

/**
 * Prose extracted from the platform repository, rendered with its emphasis intact.
 *
 * Not run through this site's MDX renderer: that would reformat lists, tables and links
 * written for GitHub. Not stripped to plain text either — "the **one** piece of derived
 * state whose loss is not recoverable" is a different sentence with the asterisks showing.
 * Four inline constructs is what these documents actually use.
 */
export function ProseBlock({ text }: { text: string }): React.JSX.Element {
  return (
    <>
      {parseBlocks(text).map((block, i) => (
        <p
          key={i}
          className={
            block.listItem
              ? "mt-1.5 border-l border-border pl-3 text-sm text-muted-foreground"
              : "mt-2 text-sm text-muted-foreground"
          }
        >
          {block.tokens.map((token, j) => (
            <Token key={j} token={token} />
          ))}
        </p>
      ))}
    </>
  );
}

function Token({ token }: { token: InlineToken }): React.JSX.Element {
  switch (token.kind) {
    case "strong":
      return <strong className="text-foreground">{token.value}</strong>;
    case "em":
      return <em>{token.value}</em>;
    case "code":
      return <code className="text-xs">{token.value}</code>;
    case "link":
      return (
        <a
          // Relative links point into the platform repository, not at this site.
          href={
            token.href.startsWith("http")
              ? token.href
              : `${project.repo}/blob/${provenance.sha}/${token.href.replace(/^\.\//, "")}`
          }
          rel="noreferrer noopener"
          target="_blank"
          className="text-primary underline-offset-4 hover:underline"
        >
          {token.value}
        </a>
      );
    default:
      return <>{token.value}</>;
  }
}
