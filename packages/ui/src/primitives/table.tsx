import type * as React from "react";

import { cn } from "../lib/cn";

/**
 * Hairlines only. No zebra striping, no borders around cells, no container.
 *
 * A reference table is the one place this design deliberately breaks the reading measure:
 * a forty-row table squeezed into 72ch is unreadable, so the wrapper scrolls itself rather
 * than making the page scroll sideways.
 */
export function Table({
  className,
  fixed = false,
  ...props
}: React.TableHTMLAttributes<HTMLTableElement> & { fixed?: boolean }): React.JSX.Element {
  return (
    <div className="w-full overflow-x-auto">
      {/*
        `table-fixed` is what makes a truncating column truncate. Under automatic layout a
        cell has no definite width, so `text-overflow: ellipsis` never applies and a long
        description either wraps to four lines or squeezes its neighbours to nothing —
        both of which were observed before the widths became explicit.
      */}
      <table
        className={cn("w-full border-collapse text-sm", fixed && "table-fixed", className)}
        {...props}
      />
    </div>
  );
}

export function TableHeader(props: React.HTMLAttributes<HTMLTableSectionElement>): React.JSX.Element {
  return <thead {...props} />;
}

export function TableBody(props: React.HTMLAttributes<HTMLTableSectionElement>): React.JSX.Element {
  return <tbody {...props} />;
}

export function TableRow({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableRowElement>): React.JSX.Element {
  return (
    <tr
      className={cn(
        "border-b border-border align-top transition-colors hover:bg-muted",
        // A row linked to directly is highlighted, so a deep link lands somewhere visible.
        "target:bg-accent",
        className,
      )}
      {...props}
    />
  );
}

export function TableHead({
  className,
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement>): React.JSX.Element {
  return (
    <th
      className={cn(
        "border-b border-border py-1 pr-3 text-left text-[11px] font-semibold uppercase",
        "leading-4 tracking-wide text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

export function TableCell({
  className,
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement>): React.JSX.Element {
  // Deliberately tight. A reference table exists to be scanned, and every extra pixel of
  // row padding is a row that falls below the fold on a sixty-row page.
  return <td className={cn("py-[2px] pr-3 leading-4", className)} {...props} />;
}
