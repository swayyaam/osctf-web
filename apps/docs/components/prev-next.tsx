import { neighbours, siteNav } from "@osctf/content";
import Link from "next/link";

/**
 * One hairline row at the foot of a page. The order comes from the navigation tree's
 * depth-first link order, so "next" always means the next thing a reader would reach by
 * scrolling the sidebar downwards — the same order `[` and `]` walk.
 */
export function PrevNext({ href }: { href: string }): React.JSX.Element | null {
  const { previous, next } = neighbours(siteNav, href);
  if (!previous && !next) return null;

  return (
    <nav
      aria-label="Reading order"
      className="mt-12 flex items-stretch justify-between gap-4 border-t border-border pt-4 text-sm"
    >
      {previous ? (
        <Link href={previous.href} className="group min-w-0 flex-1">
          <span className="block text-xs text-muted-foreground">Previous</span>
          <span className="block truncate transition-colors group-hover:text-primary">
            {previous.title}
          </span>
        </Link>
      ) : (
        <span className="flex-1" />
      )}
      {next ? (
        <Link href={next.href} className="group min-w-0 flex-1 text-right">
          <span className="block text-xs text-muted-foreground">Next</span>
          <span className="block truncate transition-colors group-hover:text-primary">
            {next.title}
          </span>
        </Link>
      ) : (
        <span className="flex-1" />
      )}
    </nav>
  );
}
