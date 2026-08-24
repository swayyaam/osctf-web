import { configGroup, constraintSummary, groupBy, parseDuration } from "@osctf/content";
import { type ReferenceRow, ReferenceTable } from "@osctf/ui";

import { generated } from "@/lib/generated";

type Variable = (typeof generated.config.variables)[number];

/*
 * `max-w-0` plus `truncate` is the table idiom for "take the space that is left and
 * ellipsize". Without it the two prose columns wrap, rows grow to four lines each, and a
 * sixty-row reference shows twelve rows on a screen — which defeats the point of a
 * reference. The full text is in the `title` and on the row's own anchor.
 */
const HEADERS = [
  { label: "Variable", width: "24%", className: "truncate font-mono text-xs" },
  { label: "Type", width: "9%", className: "truncate font-mono text-xs text-muted-foreground" },
  { label: "Default", width: "16%", className: "truncate font-mono text-xs" },
  { label: "Constraint", width: "20%", className: "truncate text-xs text-muted-foreground" },
  { label: "Notes", width: "31%", className: "truncate text-xs text-muted-foreground" },
];

/**
 * Every environment variable the platform reads.
 *
 * The `Notes` column is the field's own Go doc comment, which is frequently the ONLY
 * written record of an operational hazard — that a WebSocket cap is clamped at startup, or
 * that a hashing concurrency of zero derives from host memory. Rewriting those as prose
 * would have lost them.
 */
export function ConfigTable(): React.JSX.Element {
  const variables = [...generated.config.variables].sort((a, b) => a.name.localeCompare(b.name));
  const undocumented = new Set<string>(generated.config.undocumentedInEnvExample);

  const rows: ReferenceRow[] = variables.map((v) => ({
    id: v.name,
    search: `${v.name} ${v.type} ${v.default ?? ""} ${v.doc} ${configGroup(v.name)}`,
    cells: [
      <span key="n" className="text-foreground">
        {v.name}
      </span>,
      v.type,
      <DefaultCell key="d" variable={v} />,
      <span key="c" title={v.constraints.join(" · ")}>
        {constraintSummary(v.constraints, v.name) || "—"}
      </span>,
      <span key="doc" title={v.doc || undefined}>
        {undocumented.has(v.name) ? (
          <span className="pr-1 text-foreground" title="Read by the platform, absent from .env.example">
            [not in .env.example]
          </span>
        ) : null}
        {firstSentence(v.doc)}
      </span>,
    ],
  }));

  return (
    <>
      <ReferenceTable
        headers={HEADERS}
        rows={rows}
        filterLabel="Filter variables — try OSCTF_INSTANCE, plugin, or a default value"
        emptyMessage="No variable matches that."
      />
      <p className="text-xs text-muted-foreground">
        Grouped:{" "}
        {groupBy(variables, (v) => configGroup(v.name))
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([group, items]) => `${group} (${String(items.length)})`)
          .join(" · ")}
      </p>
    </>
  );
}

function DefaultCell({ variable }: { variable: Variable }): React.JSX.Element {
  if (variable.required) return <span className="text-foreground">required</span>;
  if (variable.default === null || variable.default === "") {
    return <span className="text-muted-foreground">—</span>;
  }
  const duration = parseDuration(variable.default);
  return (
    <>
      {variable.default}
      {duration?.human ? (
        <span className="pl-1 text-muted-foreground">({duration.human})</span>
      ) : null}
    </>
  );
}

/** The doc comment's first sentence; the rest is on the row's own anchor. */
function firstSentence(doc: string): string {
  if (doc.trim() === "") return "—";
  const first = doc.split("\n\n")[0] ?? doc;
  const stop = /(?<=\.)\s/.exec(first);
  const sentence = stop ? first.slice(0, stop.index + 1) : first;
  return sentence;
}
