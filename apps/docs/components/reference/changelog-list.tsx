import { Badge } from "@osctf/ui";

import { generated } from "@/lib/generated";
import { project } from "@/lib/site";
import { ProseBlock } from "./prose-block";

/**
 * The release history, split by version heading and deep-linkable per release.
 *
 * The `Unreleased` block is rendered as `In progress` rather than hidden or promoted. That
 * distinction is the whole point of the site's status vocabulary: work on `main` is real
 * and unreleased, and both halves of that matter to somebody deciding what to run.
 */
export function ChangelogList(): React.JSX.Element {
  return (
    <div className="max-w-none">
      {generated.changelog.releases.map((release) => (
        <section
          key={release.slug}
          id={release.slug}
          className="group mt-10 scroll-mt-20 border-t border-border pt-4"
        >
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="!mt-0 !border-0 !pt-0 font-mono text-lg font-semibold">
              {release.version}
            </h2>
            {release.unreleased ? (
              <Badge tone="in-progress">In progress</Badge>
            ) : (
              <Badge tone="shipped">Shipped</Badge>
            )}
            {release.title ? (
              <span className="text-sm text-muted-foreground">{release.title}</span>
            ) : null}
            <a
              href={`#${release.slug}`}
              aria-label={`Link to ${release.version}`}
              className="text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
            >
              #
            </a>
          </div>

          {release.sections.map((section, i) =>
            section.body.trim() === "" && section.heading === "" ? null : (
              <div key={`${release.slug}-${String(i)}`} className="mt-4">
                {section.heading ? (
                  <h3 className="!mt-0 text-sm font-semibold">{section.heading}</h3>
                ) : null}
                <ProseBlock text={section.body} />
              </div>
            ),
          )}
        </section>
      ))}

      <p className="mt-10 border-t border-border pt-4 text-xs text-muted-foreground">
        Rendered from{" "}
        <a
          href={`${project.repo}/blob/main/CHANGELOG.md`}
          rel="noreferrer noopener"
          target="_blank"
          className="font-mono transition-colors hover:text-foreground"
        >
          CHANGELOG.md
        </a>
        . {generated.changelog.releaseCount} released version
        {generated.changelog.releaseCount === 1 ? "" : "s"}.
      </p>
    </div>
  );
}
