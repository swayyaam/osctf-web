import { groupBy, metricSubsystem } from "@osctf/content";
import { type ReferenceRow, ReferenceTable } from "@osctf/ui";

import { generated } from "@/lib/generated";

const HEADERS = [
  { label: "Metric", width: "30%", className: "truncate font-mono text-xs" },
  { label: "Type", width: "13%", className: "truncate text-xs text-muted-foreground" },
  { label: "Labels", width: "18%", className: "truncate font-mono text-xs text-muted-foreground" },
  { label: "Description", width: "39%", className: "truncate text-xs text-muted-foreground" },
];

/**
 * Every `osctf_*` metric the platform declares.
 *
 * The count is 38, and it is worth knowing why it is not 42: a grep for the prefix also
 * finds two cookie names and two test token fixtures. Publishing those would send an
 * operator hunting for a time series that does not exist, so the extractor matches
 * Prometheus declarations instead.
 */
export function MetricsTable(): React.JSX.Element {
  const metrics = generated.metrics.metrics;

  const rows: ReferenceRow[] = metrics.map((m) => ({
    id: m.name,
    search: `${m.name} ${m.kind} ${m.labels.join(" ")} ${m.help} ${metricSubsystem(m.name)}`,
    cells: [
      <span key="n" className="text-foreground">
        {m.name}
      </span>,
      `${m.kind}${m.vector ? " (labelled)" : ""}`,
      m.labels.length > 0 ? m.labels.join(", ") : "—",
      <span key="h" title={m.help}>
        {m.help}
      </span>,
    ],
  }));

  return (
    <>
      <ReferenceTable
        headers={HEADERS}
        rows={rows}
        filterLabel="Filter metrics — try plugin, scoreboard, or _total"
        emptyMessage="No metric matches that."
      />
      <p className="text-xs text-muted-foreground">
        By subsystem:{" "}
        {groupBy(metrics, (m) => metricSubsystem(m.name))
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([group, items]) => `${group} (${String(items.length)})`)
          .join(" · ")}
      </p>
    </>
  );
}
