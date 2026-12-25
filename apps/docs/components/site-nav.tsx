"use client";

import { type NavNode, type NavSection, siteNav, trail } from "@osctf/content";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

/*
 * Tree geometry, in SVG units. One unit is a sixteenth of a rem: the drawing is sized in
 * rem, like the rows, so the branches still meet their labels when a reader raises the
 * browser's text size.
 */
/** Row heights: dense beside a page, taller where the reader is using a thumb. */
const ROW = { pointer: 30, touch: 40 } as const;
const TRUNK = 6;
const CURVE = 6;
const INDENT = 20;
const rem = (units: number): string => `${String(units / 16)}rem`;

/** Rows a node occupies. A nested section is its own title plus everything beneath it. */
function rowCount(node: NavNode): number {
  return node.kind === "link" ? 1 : 1 + node.children.reduce((n, c) => n + rowCount(c), 0);
}

function Branches({
  nodes,
  activeIndex,
  row,
}: {
  nodes: readonly NavNode[];
  activeIndex: number;
  row: number;
}): React.JSX.Element {
  const centres = nodes.map(
    (_, i) => nodes.slice(0, i).reduce((n, node) => n + rowCount(node), 0) * row + row / 2,
  );
  const height = nodes.reduce((n, node) => n + rowCount(node), 0) * row;
  const branch = (y: number, from: number): string =>
    `M ${String(TRUNK)} ${String(from)} V ${String(y - CURVE)} ` +
    `a ${String(CURVE)} ${String(CURVE)} 0 0 0 ${String(CURVE)} ${String(CURVE)} H ${String(INDENT)}`;
  const activeY = centres[activeIndex];

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${String(INDENT)} ${String(height)}`}
      style={{ width: rem(INDENT), height: rem(height) }}
      className="pointer-events-none absolute left-0 top-0 fill-none"
    >
      {/* Each branch starts where the previous one left the trunk, so no segment is drawn twice. */}
      {centres.map((y, i) => (
        <path
          key={y}
          d={branch(y, i === 0 ? 0 : (centres[i - 1] ?? 0) - CURVE)}
          className="stroke-border"
        />
      ))}
      {activeY === undefined ? null : (
        <path
          key={`active-${String(activeY)}`}
          d={branch(activeY, 0)}
          pathLength={1}
          className="nav-trace stroke-primary"
          strokeWidth={1.5}
        />
      )}
    </svg>
  );
}

function Tree({
  nodes,
  pathname,
  row,
}: {
  nodes: readonly NavNode[];
  pathname: string;
  row: number;
}): React.JSX.Element {
  return (
    <div className="relative">
      <Branches
        nodes={nodes}
        row={row}
        activeIndex={nodes.findIndex((node) => trail([node], pathname).length > 0)}
      />
      <ul style={{ paddingLeft: rem(INDENT) }}>
        {nodes.map((node) =>
          node.kind === "section" ? (
            <li key={node.title}>
              <p
                style={{ height: rem(row) }}
                className="flex items-center px-2 text-sm font-medium text-foreground"
              >
                {node.title}
              </p>
              <Tree nodes={node.children} pathname={pathname} row={row} />
            </li>
          ) : (
            <li key={node.href}>
              <Link
                href={node.href}
                aria-current={pathname === node.href ? "page" : undefined}
                style={{ height: rem(row) }}
                className={
                  pathname === node.href
                    ? "flex items-center rounded-md bg-accent px-2 text-sm font-medium text-primary -outline-offset-2"
                    : "flex items-center rounded-md px-2 text-sm text-muted-foreground -outline-offset-2 transition-colors hover:bg-muted hover:text-foreground"
                }
              >
                <span className="truncate">{node.title}</span>
              </Link>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}

function Section({
  section,
  pathname,
  row,
}: {
  section: NavSection;
  pathname: string;
  row: number;
}): React.JSX.Element {
  const isCurrent = trail([section], pathname).length > 0;
  return (
    <li>
      <p
        className={
          isCurrent
            ? "mb-1 text-sm font-semibold text-foreground"
            : "mb-1 text-sm font-semibold text-muted-foreground"
        }
      >
        {section.title}
      </p>
      <Tree nodes={section.children} pathname={pathname} row={row} />
    </li>
  );
}

/** Where the reader left the column. Every page renders its own frame, so state would be lost. */
let lastScrollTop = 0;

/**
 * Renders whatever tree it is handed. It knows no page titles and no section names —
 * those live in `@osctf/content`, as data. Adding a page never edits this file.
 *
 * Sections are expanded, always. There is no disclosure control here on purpose: the
 * branches show the shape of the documentation, and folding them would hide it again.
 */
export function SiteNav({
  density = "pointer",
}: {
  density?: keyof typeof ROW;
}): React.JSX.Element {
  const row = ROW[density];
  const pathname = usePathname();
  const ref = useRef<HTMLUListElement>(null);

  // Navigating remounts this column at the top, which could leave the current page out of
  // sight. Put it back where it was, then move only if the current link is still hidden.
  useLayoutEffect(() => {
    const scroller = ref.current?.closest("nav");
    if (!scroller) return;
    scroller.scrollTop = lastScrollTop;

    const link = scroller.querySelector('[aria-current="page"]');
    if (link) {
      const box = link.getBoundingClientRect();
      const frame = scroller.getBoundingClientRect();
      if (box.top < frame.top || box.bottom > frame.bottom) {
        scroller.scrollTop += box.top - frame.top - (frame.height - box.height) / 2;
      }
    }

    const remember = (): void => {
      lastScrollTop = scroller.scrollTop;
    };
    remember();
    scroller.addEventListener("scroll", remember, { passive: true });
    return () => {
      scroller.removeEventListener("scroll", remember);
    };
  }, [pathname]);

  return (
    <ul ref={ref} className="space-y-5 pl-3">
      {siteNav.nodes.map((node) =>
        node.kind === "section" ? (
          <Section key={node.title} section={node} pathname={pathname} row={row} />
        ) : (
          <li key={node.href}>
            <Tree nodes={[node]} pathname={pathname} row={row} />
          </li>
        ),
      )}
    </ul>
  );
}
