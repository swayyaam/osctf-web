import { readFileSync } from "node:fs";
import { join } from "node:path";

import { diagram } from "@/lib/generated";
import { provenance } from "@/lib/generated";

/**
 * Renders an architecture diagram INLINE rather than through `<img>`.
 *
 * Inlining is what makes the asset themeable: every neutral stroke in the source was
 * re-expressed as `currentColor` at extraction time, so an inlined figure follows the
 * page's own text colour and one asset serves both themes. Through `<img>` it would be
 * stuck in an isolated rendering context and need a second export.
 *
 * The caption stamps the `.excalidraw` file and the commit, which is the same habit the
 * platform repo already applies to its own exports.
 */
export function Diagram({ name, caption }: { name: string; caption?: string }): React.JSX.Element {
  const meta = diagram(name);
  const svg = readFileSync(join(process.cwd(), "public", meta.file), "utf8");

  return (
    <figure className="my-8 max-w-none">
      <div
        className="overflow-x-auto border border-border p-3 text-foreground"
        // The SVG is produced by this repo's own extractor from a file in the platform
        // repo; it contains no script and no external reference.
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <figcaption className="mt-2 text-xs text-muted-foreground">
        {caption ?? meta.title} · rendered from{" "}
        <a
          href={`${provenance.repo}/blob/${provenance.sha}/${meta.sourceFile}`}
          rel="noreferrer noopener"
          target="_blank"
          className="font-mono transition-colors hover:text-foreground"
        >
          {meta.sourceFile}
        </a>{" "}
        at <span className="font-mono">{provenance.shortSha}</span>
      </figcaption>
    </figure>
  );
}
