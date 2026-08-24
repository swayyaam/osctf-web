import { siteNav, trail } from "@osctf/content";
import Link from "next/link";

/**
 * One hairline row. Breadcrumbs answer "where am I in the tree" and nothing else — there
 * is no dropdown on any segment, because a breadcrumb that is also a menu is a navigation
 * control pretending to be a location indicator.
 */
export function Breadcrumbs({ href }: { href: string }): React.JSX.Element | null {
  const path = trail(siteNav.nodes, href);
  if (path.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className="mb-6 border-b border-border pb-3">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <li>
          <Link href="/docs" className="transition-colors hover:text-foreground">
            Docs
          </Link>
        </li>
        {path.map((node, index) => {
          const last = index === path.length - 1;
          const label = node.title;
          return (
            <li key={label} className="flex items-center gap-2">
              <span aria-hidden className="select-none opacity-40">
                /
              </span>
              {node.kind === "link" && !last ? (
                <Link href={node.href} className="transition-colors hover:text-foreground">
                  {label}
                </Link>
              ) : (
                <span className={last ? "text-foreground" : undefined} aria-current={last ? "page" : undefined}>
                  {label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
