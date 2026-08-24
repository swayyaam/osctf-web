import { provenance } from "@/lib/generated";
import { sourceFileUrl } from "@/lib/site";

/**
 * One muted line stamping the commit every fact on the page was extracted from, and a
 * hairline link to the file it came from.
 *
 * The platform repository already stamps its own diagram exports this way — "PNG exported
 * at 92c5755 · source verified at 92c5755" — precisely so drift is visible rather than
 * silent. The site inherits the habit: a reader who suspects a page is out of date can
 * check in one glance instead of guessing.
 */
export function PageFooter({ sourceFile }: { sourceFile?: string }): React.JSX.Element {
  const synced = new Date(provenance.syncedAt).toISOString().slice(0, 10);

  return (
    <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <span>
        Generated from{" "}
        <a
          href={`${provenance.repo}/commit/${provenance.sha}`}
          rel="noreferrer noopener"
          target="_blank"
          className="font-mono transition-colors hover:text-foreground"
        >
          OSCTF@{provenance.shortSha}
        </a>{" "}
        · {synced}
      </span>
      {sourceFile ? (
        <a
          href={sourceFileUrl(sourceFile, provenance.sha)}
          rel="noreferrer noopener"
          target="_blank"
          className="transition-colors hover:text-foreground"
        >
          Edit <span className="font-mono">{sourceFile}</span> on GitHub
        </a>
      ) : null}
    </div>
  );
}
