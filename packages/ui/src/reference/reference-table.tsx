"use client";

import { useMemo, useState } from "react";

import { cn } from "../lib/cn";
import { Input } from "../primitives/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../primitives/table";

export interface ReferenceHeader {
  readonly label: string;
  /** Applied to this column's header cell and every body cell beneath it. */
  readonly className?: string;
  /**
   * Column width, e.g. `26%`. Required on every column of a table that truncates: the
   * layout is fixed, so the widths are the design rather than a hint.
   */
  readonly width?: string;
}

export interface ReferenceRow {
  /**
   * The row's anchor id — the identifier itself, so `#OSCTF_INSTANCE_TTL` lands on it and
   * highlights it. The useful thing to send somebody is one row, not a page with sixty.
   */
  readonly id: string;
  /** Already rendered, on the server. One per header. */
  readonly cells: readonly React.ReactNode[];
  /** Everything the filter matches against for this row, lowercased by the table. */
  readonly search: string;
}

export interface ReferenceTableProps {
  readonly headers: readonly ReferenceHeader[];
  readonly rows: readonly ReferenceRow[];
  /** Placeholder for the filter input, naming what is being filtered. */
  readonly filterLabel: string;
  /** Shown when the filter matches nothing. One sentence, muted, never an illustration. */
  readonly emptyMessage?: string;
}

/**
 * A dense, filterable, deep-linkable reference table.
 *
 * **Cells arrive already rendered.** The server builds them; this component only filters,
 * so the complete table is in the HTML for a crawler, an answer engine and a reader with
 * no JavaScript — and none of the formatting logic ships to the browser. Passing column
 * `render` functions instead would put the whole reference-page renderer in the client
 * bundle, and React refuses to serialise a function across that boundary anyway.
 *
 * **Filtering replaces pagination.** Sixty rows of configuration split across pages is
 * three navigations to answer one question. There is no page control anywhere on this site.
 */
export function ReferenceTable({
  headers,
  rows,
  filterLabel,
  emptyMessage = "Nothing matches that filter.",
}: ReferenceTableProps): React.JSX.Element {
  const [filter, setFilter] = useState("");

  const haystacks = useMemo(() => rows.map((r) => r.search.toLowerCase()), [rows]);

  const visible = useMemo(() => {
    const terms = filter.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (terms.length === 0) return rows;
    return rows.filter((_, i) => terms.every((t) => (haystacks[i] ?? "").includes(t)));
  }, [rows, haystacks, filter]);

  return (
    <div className="not-prose mb-6 mt-2 max-w-none">
      <div className="flex items-baseline gap-4">
        <Input
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
          }}
          placeholder={filterLabel}
          aria-label={filterLabel}
          spellCheck={false}
          autoComplete="off"
        />
        <span className="shrink-0 font-mono text-xs text-muted-foreground" aria-live="polite">
          {visible.length === rows.length
            ? String(rows.length)
            : `${String(visible.length)} / ${String(rows.length)}`}
        </span>
      </div>

      {visible.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">{emptyMessage}</p>
      ) : (
        <Table fixed={headers.some((h) => h.width !== undefined)}>
          <TableHeader>
            <TableRow>
              {headers.map((header) => (
                <TableHead
                  key={header.label}
                  className={header.className}
                  {...(header.width === undefined ? {} : { style: { width: header.width } })}
                >
                  {header.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((row) => (
              <TableRow key={row.id} id={row.id} className="group scroll-mt-20">
                {row.cells.map((cell, index) => (
                  <TableCell
                    key={headers[index]?.label ?? String(index)}
                    className={headers[index]?.className}
                  >
                    {index === 0 ? (
                      <span className="flex items-baseline gap-1">
                        {cell}
                        <a
                          href={`#${row.id}`}
                          aria-label={`Link to ${row.id}`}
                          className={cn(
                            "text-muted-foreground opacity-0 transition-opacity",
                            "hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100",
                          )}
                        >
                          #
                        </a>
                      </span>
                    ) : (
                      cell
                    )}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
