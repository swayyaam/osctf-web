"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Command } from "cmdk";
import { useCallback, useEffect, useRef, useState } from "react";

import { cn } from "../lib/cn";
import type { PaletteAction, PaletteSearch, PaletteSearchResult } from "./action";

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Rendered in registration order, grouped by `action.group`. */
  actions: readonly PaletteAction[];
  /** Called as the reader types. Absent means actions only. */
  search?: PaletteSearch;
  onNavigate: (href: string) => void;
  /**
   * Prompt text. Defaults to something generic on purpose: this package must not know
   * what it is searching, so the consumer names its own corpus.
   */
  placeholder?: string;
}

/** Group preserving first-appearance order, which is registration order. */
function groupBy<T>(items: readonly T[], key: (item: T) => string): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = groups.get(k);
    if (list) list.push(item);
    else groups.set(k, [item]);
  }
  return [...groups];
}

/**
 * The command palette.
 *
 * It is the load-bearing piece of this design: the visible interface stays nearly empty
 * because every utility is one keystroke away rather than sitting in a toolbar. This
 * component renders whatever actions and search results it is handed and knows nothing
 * about any of them.
 *
 * It is also the only place a shadow is permitted, because a floating layer is the one
 * case where depth separation is genuinely load-bearing.
 */
export function CommandPalette({
  open,
  onOpenChange,
  actions,
  search,
  onNavigate,
  placeholder = "Search, jump to a reference row, or run a command…",
}: CommandPaletteProps): React.JSX.Element {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PaletteSearchResult[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  // Guards against an earlier, slower query overwriting a later one's results.
  const generation = useRef(0);

  // Closing resets through the handler rather than through an effect watching `open`.
  // An effect would set three pieces of state synchronously on every close and cascade a
  // render for something that is not a reaction to anything — it IS the close.
  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (!next) {
        setQuery("");
        setResults([]);
        setNotice(null);
      }
      onOpenChange(next);
    },
    [onOpenChange],
  );

  const active = query.trim().length >= 2;

  useEffect(() => {
    if (!search || !active) return;
    const mine = ++generation.current;
    void search(query).then((found) => {
      if (generation.current === mine) setResults(found);
    });
  }, [query, search, active]);

  const runAction = useCallback(
    (action: PaletteAction) => {
      void (async () => {
        const message = await action.run();
        if (message !== undefined) {
          // Inline confirmation, then close. No toast: the design has none, and a
          // notification for an action the reader just took is telling them what they know.
          setNotice(message);
          setTimeout(() => {
            setNotice(null);
            handleOpenChange(false);
          }, 1000);
        } else {
          handleOpenChange(false);
        }
      })();
    },
    [handleOpenChange],
  );

  const available = actions.filter((a) => a.available !== false);

  /*
   * ACTIONS RENDER FIRST, above search results.
   *
   * Somebody who types "copy" is naming a command, not searching for prose about copying —
   * and the corpus has plenty of the latter. Ranking a handful of exact-named commands
   * below forty text matches meant the palette's own features were the hardest thing in it
   * to reach, which is the opposite of the point.
   */

  return (
    <DialogPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/20" />
        <DialogPrimitive.Content
          aria-label="Command palette"
          className={cn(
            "fixed left-1/2 top-[12vh] z-60 w-[min(40rem,calc(100vw-2rem))] -translate-x-1/2",
            "overflow-hidden rounded-md border border-border bg-popover text-popover-foreground",
            "shadow-[var(--overlay-shadow)]",
          )}
        >
          <DialogPrimitive.Title className="sr-only">Command palette</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Search the documentation, jump to a configuration variable or endpoint, or run a command.
          </DialogPrimitive.Description>

          <Command shouldFilter={false} loop>
            <div className="flex items-center border-b border-border px-3">
              <Command.Input
                value={query}
                onValueChange={setQuery}
                placeholder={placeholder}
                className={cn(
                  "h-11 w-full bg-transparent text-sm outline-none",
                  "placeholder:text-muted-foreground",
                )}
              />
              {notice ? (
                <span className="shrink-0 pl-2 font-mono text-xs text-primary">{notice}</span>
              ) : null}
            </div>

            <Command.List className="max-h-[min(24rem,60vh)] overflow-y-auto p-1">
              <Command.Empty className="px-3 py-6 text-sm text-muted-foreground">
                Nothing matches that.
              </Command.Empty>

              {groupBy(available, (a) => a.group).map(([group, items]) => {
                const matching = items.filter((action) => matches(action, query));
                if (matching.length === 0) return null;
                return (
                  <Command.Group
                    key={group}
                    heading={group}
                    className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-muted-foreground"
                  >
                    {matching.map((action) => (
                      <Command.Item
                        key={action.id}
                        value={action.id}
                        onSelect={() => {
                          runAction(action);
                        }}
                        className={cn(
                          "flex cursor-default items-center gap-2 rounded-sm px-3 py-2 text-sm",
                          "data-[selected=true]:bg-accent",
                        )}
                      >
                        <span className="truncate">{action.label}</span>
                        {action.detail ? (
                          <span className="truncate text-xs text-muted-foreground">
                            {action.detail}
                          </span>
                        ) : null}
                        {action.shortcut ? (
                          <kbd className="ml-auto shrink-0 font-mono text-xs text-muted-foreground">
                            {action.shortcut}
                          </kbd>
                        ) : null}
                      </Command.Item>
                    ))}
                  </Command.Group>
                );
              })}

              {(active ? groupBy(results, (r) => r.group) : []).map(([group, items]) => (
                <Command.Group
                  key={group}
                  heading={group}
                  className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-muted-foreground"
                >
                  {items.map((result) => (
                    <Command.Item
                      key={result.id}
                      value={result.id}
                      onSelect={() => {
                        onNavigate(result.href);
                        handleOpenChange(false);
                      }}
                      className={cn(
                        "flex cursor-default flex-col gap-0.5 rounded-sm px-3 py-2 text-sm",
                        "data-[selected=true]:bg-accent",
                      )}
                    >
                      <span className="flex items-baseline gap-2">
                        <span className="truncate">{result.title}</span>
                        <span className="truncate text-xs text-muted-foreground">
                          {result.context}
                        </span>
                      </span>
                      {result.excerpt ? (
                        <span className="truncate text-xs text-muted-foreground">
                          {result.excerpt}
                        </span>
                      ) : null}
                    </Command.Item>
                  ))}
                </Command.Group>
              ))}
            </Command.List>
          </Command>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/**
 * Actions are matched here rather than by cmdk's own scorer, because search results and
 * actions are filtered by different things: results come back already ranked by Orama,
 * and re-scoring them against the same query would fight that ranking.
 */
function matches(action: PaletteAction, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (q === "") return true;
  const haystack = [action.label, action.group, action.detail ?? "", ...(action.keywords ?? [])]
    .join(" ")
    .toLowerCase();
  return q.split(/\s+/).every((term) => haystack.includes(term));
}
