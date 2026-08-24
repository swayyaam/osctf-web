"use client";

import { neighbours, readingOrder, siteNav } from "@osctf/content";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

export interface ShortcutContext {
  onOpenPalette: () => void;
  navigate: (href: string) => void;
  toggleTheme: () => void;
}

/** How long a `g` prefix stays armed before it lapses. */
const CHORD_MS = 1200;

/** Destinations for the `g` chord. Every entry must resolve to a page that exists. */
const GO_TO: Record<string, string | undefined> = {
  h: "/",
  d: "/docs",
  r: "/roadmap",
};

/**
 * Every keyboard shortcut the site has. Each one is also a palette action — the keyboard
 * is an accelerator, never the only path to anything.
 *
 * Two rules the handler enforces, both of which are the difference between a shortcut
 * that helps and one that ruins a form:
 *
 *   - **Never fire while the reader is typing.** An input, textarea or contenteditable
 *     swallows everything unbounded; `/` in particular would be unusable otherwise.
 *   - **Never fire alongside a modifier**, except the palette's own `⌘K`/`Ctrl-K`. `t` is
 *     a theme toggle; `⌘T` is the browser's new tab and must stay that way.
 */
export function useShortcuts(ctx: ShortcutContext): void {
  const router = useRouter();
  const pathname = usePathname();
  // A ref, not state: re-rendering on every keystroke of a chord would be absurd.
  const chord = useRef<{ key: string; at: number } | null>(null);

  useEffect(() => {
    const isTyping = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      if (target.isContentEditable) return true;
      const tag = target.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    };

    const onKeyDown = (event: KeyboardEvent): void => {
      const mod = event.metaKey || event.ctrlKey;

      if (mod && event.key.toLowerCase() === "k") {
        event.preventDefault();
        ctx.onOpenPalette();
        return;
      }

      if (isTyping(event.target) || event.altKey || mod) return;

      const armed =
        chord.current !== null && Date.now() - chord.current.at < CHORD_MS
          ? chord.current.key
          : null;
      chord.current = null;

      if (armed === "g") {
        // Only routes that exist. `g a` and `g c` belong here too and are added when the
        // API reference and changelog land — a shortcut that 404s is worse than one that
        // does nothing, because the reader assumes they mistyped.
        const destination = GO_TO[event.key.toLowerCase()];
        if (destination !== undefined) {
          event.preventDefault();
          ctx.navigate(destination);
        }
        return;
      }

      switch (event.key) {
        case "g":
          chord.current = { key: "g", at: Date.now() };
          return;
        case "/": {
          event.preventDefault();
          ctx.onOpenPalette();
          return;
        }
        case "t":
          event.preventDefault();
          ctx.toggleTheme();
          return;
        case "?":
          event.preventDefault();
          ctx.navigate("/docs/keyboard");
          return;
        case "[":
        case "]": {
          const { previous, next } = neighbours(siteNav, pathname);
          const target = event.key === "[" ? previous : next;
          if (target) {
            event.preventDefault();
            ctx.navigate(target.href);
          }
          return;
        }
        case "j":
        case "k": {
          // Move through the navigation tree. This is deliberately NOT bound inside the
          // palette: its input has focus there, so a bare letter types rather than moves,
          // which is why cmdk uses arrows and Ctrl-n/Ctrl-p and so does this site.
          event.preventDefault();
          const order = readingOrder(siteNav);
          const at = order.findIndex((l) => l.href === pathname);
          const step = event.key === "j" ? 1 : -1;
          const target = at === -1 ? order[0] : order[at + step];
          if (target) ctx.navigate(target.href);
          return;
        }
        case "y": {
          // Copy a link to the heading nearest the top of the viewport — the one the
          // reader is looking at, which is what "this heading" means when scrolling.
          event.preventDefault();
          const heading = nearestHeadingId();
          if (heading !== null) {
            void navigator.clipboard.writeText(`${location.origin}${pathname}#${heading}`);
          }
          return;
        }
        default:
          return;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [ctx, pathname, router]);
}

function nearestHeadingId(): string | null {
  const headings = [...document.querySelectorAll<HTMLElement>("h2[id], h3[id], h4[id]")];
  let best: { id: string; distance: number } | null = null;
  for (const heading of headings) {
    const top = heading.getBoundingClientRect().top;
    // Headings above the fold count as "passed"; prefer the closest one at or above
    // reading position rather than the closest in absolute terms.
    const distance = top <= 96 ? 96 - top : (top - 96) * 4;
    if (best === null || distance < best.distance) best = { id: heading.id, distance };
  }
  return best?.id ?? null;
}
