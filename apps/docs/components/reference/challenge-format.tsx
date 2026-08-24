import { type ReferenceRow, ReferenceTable } from "@osctf/ui";

import { generated } from "@/lib/generated";

interface FieldRow {
  readonly field: string;
  readonly table: string;
  readonly type: string;
  readonly constraint: string;
  readonly usedBy: number;
}

/**
 * The `challenge.yaml` field reference, assembled from the DATABASE and from the example
 * challenges together.
 *
 * The schema says what is accepted; the examples say what is actually used. A field with a
 * valid range that no bundled challenge sets is a different thing from one every challenge
 * sets, and the `Examples` column is the cheapest way to show which is which.
 */
export function ChallengeFormat(): React.JSX.Element {
  const { schema, challenges } = generated;

  const usage = new Map<string, number>();
  for (const challenge of challenges.challenges) {
    for (const key of Object.keys(challenge.fields)) {
      usage.set(key, (usage.get(key) ?? 0) + 1);
    }
  }

  const rows: FieldRow[] = [];

  for (const table of schema.tables) {
    if (table.name !== "challenges") continue;
    for (const column of table.columns) {
      const enumValues = schema.enums.find(
        (e) => e.table === table.name && e.column === column.name,
      );
      const range = schema.ranges.find((r) => r.table === table.name && r.column === column.name);
      const runtime = schema.runtimeValidated.find(
        (r) => r.table === table.name && r.column === column.name,
      );

      rows.push({
        field: column.name,
        table: table.name,
        type: column.type,
        constraint: enumValues
          ? enumValues.values.map((v) => `'${v}'`).join(" | ")
          : range
            ? `${String(range.min)} – ${String(range.max)}${column.default === null ? "" : `, default ${column.default}`}`
            : runtime
              ? "runtime registry — validated at write time against installed plugins"
              : column.notNull
                ? `NOT NULL${column.default === null ? "" : `, default ${column.default}`}`
                : column.default === null
                  ? "optional"
                  : `default ${column.default}`,
        usedBy: usage.get(column.name) ?? 0,
      });
    }
  }

  const headers = [
    { label: "Field", width: "24%", className: "truncate font-mono text-xs" },
    { label: "Type", width: "16%", className: "truncate font-mono text-xs text-muted-foreground" },
    { label: "Accepts", width: "46%", className: "truncate font-mono text-xs text-muted-foreground" },
    { label: "Examples", width: "14%", className: "truncate text-xs text-muted-foreground" },
  ];

  const tableRows: ReferenceRow[] = rows.map((r) => ({
    id: r.field,
    search: `${r.field} ${r.type} ${r.constraint}`,
    cells: [
      <span key="f" className="text-foreground">
        {r.field}
      </span>,
      r.type,
      <span key="c" title={r.constraint}>
        {r.constraint}
      </span>,
      r.usedBy === 0 ? "—" : `${String(r.usedBy)} of ${String(challenges.count)}`,
    ],
  }));

  return (
    <ReferenceTable
      headers={headers}
      rows={tableRows}
      filterLabel="Filter fields — try flag, instancing, or limit"
      emptyMessage="No field matches that."
    />
  );
}

/** The cross-field constraints, which no single column can express. */
export function ChallengeCrossFieldChecks(): React.JSX.Element {
  const checks = generated.schema.checks.filter((c) => c.table === "challenges");
  if (checks.length === 0) return <p className="text-sm text-muted-foreground">None.</p>;

  return (
    <ul className="my-4 space-y-2 text-sm">
      {checks.map((check) => (
        <li key={check.name} id={check.name} className="scroll-mt-20">
          <code className="text-xs">{check.name}</code>
          <div className="mt-0.5 font-mono text-xs text-muted-foreground">{check.definition}</div>
        </li>
      ))}
    </ul>
  );
}
