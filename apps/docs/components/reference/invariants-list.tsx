import { Badge } from "@osctf/ui";

import { generated, provenance } from "@/lib/generated";
import { ProseBlock } from "./prose-block";
import { project } from "@/lib/site";

/**
 * The platform's invariants, each beside the tests that enforce it.
 *
 * Rendering the enforcing tests is the entire reason this page is worth publishing. An
 * invariant with no named test is an intention; one with a named test is a property
 * somebody can go and check. Where a test is missing the page says so rather than quietly
 * presenting the claim on its own.
 */
export function InvariantsList(): React.JSX.Element {
  return (
    <div className="max-w-none">
      <p className="text-sm text-muted-foreground">
        {generated.invariants.count} invariants.{" "}
        {generated.invariants.unpinned.length === 0
          ? "Every one names the tests that enforce it."
          : `${String(generated.invariants.count - generated.invariants.unpinned.length)} name the tests that enforce them.`}
      </p>

      {generated.invariants.invariants.map((invariant) => (
        <section
          key={invariant.slug}
          id={invariant.slug}
          className="group mt-8 scroll-mt-20 border-t border-border pt-4"
        >
          <div className="flex flex-wrap items-baseline gap-2">
            <h3 className="!mt-0 text-base font-semibold">{invariant.title}</h3>
            {invariant.pinnedBy.length === 0 ? (
              <Badge
                tone="design-only"
                title="No single enforcing test is named in INVARIANTS.md"
              >
                Not pinned by one test
              </Badge>
            ) : null}
            <a
              href={`#${invariant.slug}`}
              aria-label={`Link to ${invariant.title}`}
              className="text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
            >
              #
            </a>
          </div>

          <ProseBlock text={invariant.body} />

          {invariant.pinnedBy.length > 0 ? (
            <div className="mt-3">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Enforced by
              </span>
              <ul className="mt-1 space-y-0.5">
                {invariant.pinnedBy.map((test) => (
                  <li key={test} className="font-mono text-xs text-muted-foreground">
                    {test}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ))}

      <p className="mt-10 border-t border-border pt-4 text-xs text-muted-foreground">
        Rendered from{" "}
        <a
          href={`${project.repo}/blob/${provenance.sha}/${generated.invariants.source}`}
          rel="noreferrer noopener"
          target="_blank"
          className="font-mono transition-colors hover:text-foreground"
        >
          {generated.invariants.source}
        </a>
        .
      </p>
    </div>
  );
}
