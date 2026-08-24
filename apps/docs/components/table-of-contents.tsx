"use client";

import type { TOCItemType } from "fumadocs-core/server";
import { useEffect, useState } from "react";

/**
 * Plain text, one level of indentation, active item in blue. No progress bar, no
 * percentage, no scroll indicator — a reader who wants to know how much is left can see
 * the scrollbar.
 *
 * Tracking uses one IntersectionObserver over the headings rather than a scroll handler:
 * a scroll listener runs on every frame of every scroll on every page, and this needs to
 * run when a heading crosses a line.
 */
export function TableOfContents({
  items,
}: {
  items: readonly TOCItemType[];
}): React.JSX.Element | null {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    if (items.length === 0) return;
    const ids = items.map((i) => i.url.replace(/^#/, ""));
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        // The topmost visible heading is the one the reader is under. When none is on
        // screen — mid-section, scrolled past a long body — the last one crossed stays.
        const first = ids.find((id) => visible.has(id));
        if (first !== undefined) setActive(first);
      },
      // Bias the band to the upper part of the viewport so the highlight moves when a
      // heading reaches reading position, not when it reaches the bottom of the screen.
      { rootMargin: "-80px 0px -70% 0px", threshold: 0 },
    );

    for (const el of elements) observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [items]);

  if (items.length === 0) return null;

  return (
    <nav aria-labelledby="toc-heading">
      <p
        id="toc-heading"
        className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
      >
        On this page
      </p>
      <ul className="mt-3 space-y-1.5">
        {items.map((item) => {
          const id = item.url.replace(/^#/, "");
          const isActive = active === id;
          return (
            <li key={item.url} style={{ paddingLeft: `${String((item.depth - 2) * 12)}px` }}>
              <a
                href={item.url}
                aria-current={isActive ? "location" : undefined}
                className={
                  isActive
                    ? "block text-sm text-primary"
                    : "block text-sm text-muted-foreground transition-colors hover:text-foreground"
                }
              >
                {item.title}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
