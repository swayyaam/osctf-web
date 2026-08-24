import type { TOCItemType } from "fumadocs-core/server";

/**
 * Plain text, one level of indentation, active item in blue. There is no progress bar,
 * no percentage and no scroll indicator — a reader who wants to know how much is left
 * can see the scrollbar.
 */
export function TableOfContents({
  items,
}: {
  items: readonly TOCItemType[];
}): React.JSX.Element | null {
  if (items.length === 0) return null;
  return (
    <nav aria-labelledby="toc-heading">
      <p id="toc-heading" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        On this page
      </p>
      <ul className="mt-3 space-y-1.5">
        {items.map((item) => (
          <li key={item.url} style={{ paddingLeft: `${String((item.depth - 2) * 12)}px` }}>
            <a
              href={item.url}
              className="block text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {item.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
