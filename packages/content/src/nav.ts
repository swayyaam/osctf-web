import type { FeatureStatus } from "./status";

/**
 * The navigation tree is DATA. Adding a documentation page edits this file; it never
 * edits a component. The renderer walks whatever it is given and knows nothing about
 * which sections exist.
 *
 * Sections render expanded by default. An accordion that hides the shape of the
 * documentation costs a reader one interaction on every navigation to save vertical
 * space nobody asked to reclaim.
 */
export interface NavLink {
  readonly kind: "link";
  readonly title: string;
  readonly href: string;
  /** Shown as a badge beside the title when the page describes unshipped work. */
  readonly status?: FeatureStatus;
  /** True when the page's body is produced by the sync pipeline. */
  readonly generated?: boolean;
}

export interface NavSection {
  readonly kind: "section";
  readonly title: string;
  /** Set when the section itself is a page, e.g. `/docs/architecture/overview`. */
  readonly href?: string;
  readonly children: readonly NavNode[];
}

export type NavNode = NavLink | NavSection;

export interface NavTree {
  readonly nodes: readonly NavNode[];
}

/** Depth-first walk over every link in a tree. */
export function* walkLinks(nodes: readonly NavNode[]): Generator<NavLink> {
  for (const node of nodes) {
    if (node.kind === "link") yield node;
    else yield* walkLinks(node.children);
  }
}

/** The chain of nodes from the root down to `href`, for breadcrumbs. */
export function trail(nodes: readonly NavNode[], href: string): NavNode[] {
  for (const node of nodes) {
    if (node.kind === "link") {
      if (node.href === href) return [node];
      continue;
    }
    if (node.href === href) return [node];
    const below = trail(node.children, href);
    if (below.length > 0) return [node, ...below];
  }
  return [];
}

/**
 * Flat reading order, which is what `[` and `]` walk and what prev/next uses. It is the
 * tree's depth-first link order, so "next" always means "the next thing a reader would
 * reach by scrolling the sidebar downwards".
 */
export function readingOrder(tree: NavTree): NavLink[] {
  return [...walkLinks(tree.nodes)];
}

export function neighbours(
  tree: NavTree,
  href: string,
): { previous: NavLink | null; next: NavLink | null } {
  const order = readingOrder(tree);
  const i = order.findIndex((l) => l.href === href);
  if (i === -1) return { previous: null, next: null };
  return { previous: order[i - 1] ?? null, next: order[i + 1] ?? null };
}
