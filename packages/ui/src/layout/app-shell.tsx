import type * as React from "react";

import { cn } from "../lib/cn";

export interface AppShellProps {
  /**
   * The persistent left column. Rendered on desktop and tablet; on mobile the consumer
   * is expected to supply the same tree to a drawer instead.
   */
  sidebar?: React.ReactNode;
  /**
   * The right column. Present only on desktop — a table of contents that collapses a
   * layout at 1024px is worse than no table of contents.
   */
  aside?: React.ReactNode;
  /** Header contents. The shell supplies the hairline and the sticky behaviour only. */
  header?: React.ReactNode;
  /** Footer contents, below the content column. */
  footer?: React.ReactNode;
  /** Announced to screen readers and skipped to by the skip link. */
  children: React.ReactNode;
  /**
   * Widen the content column past the reading measure. Reference tables want the full
   * width; prose does not.
   */
  wide?: boolean;
}

/**
 * The three-column application frame: persistent left column, content, right column.
 * Two columns on tablet (no right column), one on mobile.
 *
 * This component knows nothing about what it is framing. It takes slots, renders
 * hairlines between them, and owns the skip link and the landmark elements. That is
 * what lets a second application in this workspace — a dashboard, a console — reuse it
 * without first having to remove assumptions about reference material.
 *
 * There is no shadow anywhere in this frame. Regions are separated by 1px borders,
 * which is the whole vocabulary.
 */
export function AppShell({
  sidebar,
  aside,
  header,
  footer,
  children,
  wide = false,
}: AppShellProps): React.JSX.Element {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a
        href="#main"
        className={cn(
          "sr-only z-50 focus:not-sr-only focus:fixed focus:left-3 focus:top-3",
          "focus:rounded-md focus:border focus:border-border focus:bg-background",
          "focus:px-3 focus:py-2 focus:text-sm focus:outline-2 focus:outline-offset-2 focus:outline-ring",
        )}
      >
        Skip to content
      </a>

      {header ? (
        <header className="sticky top-0 z-20 border-b border-border bg-background">
          <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-4 px-4 lg:px-6">
            {header}
          </div>
        </header>
      ) : null}

      <div className="mx-auto flex max-w-[1600px] items-start px-0 lg:px-6">
        {sidebar ? (
          <nav
            aria-label="Sections"
            className={cn(
              "sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-64 shrink-0 overflow-y-auto",
              "border-r border-border py-6 pr-4 md:block",
            )}
          >
            {sidebar}
          </nav>
        ) : null}

        <main id="main" className="min-w-0 flex-1 px-4 py-8 lg:px-8">
          <article className={cn("min-w-0", wide ? "max-w-none" : "max-w-measure")}>
            {children}
          </article>
          {footer ? (
            <div className="mt-16 border-t border-border pt-4 text-sm text-muted-foreground">
              {footer}
            </div>
          ) : null}
        </main>

        {aside ? (
          <aside
            aria-label="On this page"
            className={cn(
              "sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-56 shrink-0 overflow-y-auto",
              "border-l border-border py-8 pl-4 xl:block",
            )}
          >
            {aside}
          </aside>
        ) : null}
      </div>
    </div>
  );
}
