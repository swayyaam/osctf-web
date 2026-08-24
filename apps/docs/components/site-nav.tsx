"use client";

import { type NavNode, siteNav } from "@osctf/content";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Renders whatever tree it is handed. It knows no page titles and no section names —
 * those live in `@osctf/content`, as data. Adding a page never edits this file.
 *
 * Sections are expanded, always. There is no disclosure control here on purpose.
 */
function Nodes({ nodes, depth }: { nodes: readonly NavNode[]; depth: number }): React.JSX.Element {
  const pathname = usePathname();
  return (
    <ul className={depth === 0 ? "space-y-6" : "mt-1 space-y-px border-l border-border"}>
      {nodes.map((node) =>
        node.kind === "section" ? (
          <li key={node.title}>
            <p className="px-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {node.title}
            </p>
            <Nodes nodes={node.children} depth={depth + 1} />
          </li>
        ) : (
          <li key={node.href}>
            <Link
              href={node.href}
              aria-current={pathname === node.href ? "page" : undefined}
              className={
                pathname === node.href
                  ? "-ml-px block border-l border-primary px-3 py-1 text-sm font-medium text-primary"
                  : "-ml-px block border-l border-transparent px-3 py-1 text-sm text-muted-foreground transition-colors hover:border-border hover:text-foreground"
              }
            >
              {node.title}
            </Link>
          </li>
        ),
      )}
    </ul>
  );
}

export function SiteNav(): React.JSX.Element {
  return <Nodes nodes={siteNav.nodes} depth={0} />;
}
