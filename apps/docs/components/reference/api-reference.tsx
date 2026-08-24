import { compareOperations, groupBy, operationSlug } from "@osctf/content";
import { Badge } from "@osctf/ui";

import { generated } from "@/lib/generated";

type Operation = (typeof generated.openapi.operations)[number];

/**
 * The HTTP API, grouped by tag and rendered as one dense page rather than one page per
 * endpoint.
 *
 * Fifty-four operations across three or four pages is three or four navigations to compare
 * two of them. One page with anchors on every operation is `⌘F`, and the palette can jump
 * straight to `POST /api/v1/challenges/{slug}/submit`.
 */
export function ApiReference(): React.JSX.Element {
  const operations = [...generated.openapi.operations].sort(compareOperations);
  const tagDescriptions = new Map(generated.openapi.tags.map((t) => [t.name, t.description]));
  const grouped = groupBy(operations, (o) => o.tags[0] ?? "Other").sort(([a], [b]) =>
    a.localeCompare(b),
  );

  return (
    <div className="max-w-none">
      {grouped.map(([tag, items]) => (
        <section key={tag} className="mt-10">
          <h2 id={`tag-${tag.toLowerCase().replace(/\s+/g, "-")}`} className="scroll-mt-20">
            {tag}
          </h2>
          {tagDescriptions.get(tag) ? (
            <p className="text-sm text-muted-foreground">{tagDescriptions.get(tag)}</p>
          ) : null}

          {items.map((op) => (
            <OperationBlock key={operationSlug(op.method, op.path)} operation={op} />
          ))}
        </section>
      ))}
    </div>
  );
}

function OperationBlock({ operation }: { operation: Operation }): React.JSX.Element {
  const id = operationSlug(operation.method, operation.path);

  return (
    <article id={id} className="group mt-6 scroll-mt-20 border-t border-border pt-4">
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="font-mono text-xs font-semibold uppercase text-muted-foreground">
          {operation.method}
        </span>
        <span className="font-mono text-sm text-foreground">{operation.path}</span>
        {operation.deprecated ? <Badge tone="roadmap">Deprecated</Badge> : null}
        <a
          href={`#${id}`}
          aria-label={`Link to ${operation.method} ${operation.path}`}
          className="text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
        >
          #
        </a>
      </div>

      {operation.summary ? <p className="mt-1 text-sm">{operation.summary}</p> : null}
      {operation.description ? (
        <p className="mt-1 text-sm text-muted-foreground">{operation.description}</p>
      ) : null}

      <dl className="mt-3 grid gap-x-6 gap-y-1 text-xs sm:grid-cols-[7rem_1fr]">
        <dt className="text-muted-foreground">Auth</dt>
        <dd className="font-mono">
          {operation.security.length > 0 ? operation.security.join(", ") : "none"}
        </dd>

        {operation.parameters.length > 0 ? (
          <>
            <dt className="text-muted-foreground">Parameters</dt>
            <dd>
              <ul className="space-y-0.5">
                {operation.parameters.map((p) => (
                  <li key={`${p.in}-${p.name}`}>
                    <span className="font-mono">{p.name}</span>
                    <span className="pl-1 text-muted-foreground">
                      in {p.in}
                      {p.required ? ", required" : ""}
                      {p.description ? ` — ${p.description}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </dd>
          </>
        ) : null}

        {operation.requestBody !== null ? (
          <>
            <dt className="text-muted-foreground">Body</dt>
            <dd>{operation.requestBody}</dd>
          </>
        ) : null}

        <dt className="text-muted-foreground">Responses</dt>
        <dd>
          <ul className="space-y-0.5">
            {operation.responses.map((r) => (
              <li key={r.status}>
                <span className="font-mono">{r.status}</span>
                <span className="pl-1 text-muted-foreground">{r.description}</span>
              </li>
            ))}
          </ul>
        </dd>
      </dl>
    </article>
  );
}
