"use client";

import type { CommandPaletteProps, PaletteAction, PaletteSearchResult } from "@osctf/ui/palette";
import { useTheme } from "@osctf/ui/theme";
import { usePathname, useRouter } from "next/navigation";

import { siteUrl } from "@/lib/site";
import { type ComponentType, useCallback, useEffect, useRef, useState } from "react";

import { useShortcuts } from "./use-shortcuts";

type PaletteComponent = ComponentType<CommandPaletteProps>;

/**
 * Everything behind `⌘K` — Radix's dialog, cmdk, the action list, Orama, the search index
 * — is fetched on FIRST OPEN and never before.
 *
 * This is what makes a rich palette compatible with a nearly-empty content page: the page
 * ships a key handler, and the rest is paid for only by a reader who presses the key.
 *
 * Three things were needed to actually achieve that, each found by measuring the built
 * bundle rather than by reasoning about it:
 *
 *   - **Import narrowly.** `import { useTheme } from "@osctf/ui"` reaches the package
 *     barrel, which re-exports the palette; that one static import put 25 KB of cmdk and
 *     Radix into every page's first load. Client code uses `@osctf/ui/theme`.
 *   - **Do not use `next/dynamic` here.** In the App Router its chunk is added to the
 *     route's build manifest and preloaded, precisely to avoid a waterfall — which is the
 *     opposite of what is wanted for a surface most readers never open. A plain `import()`
 *     inside an effect produces an async chunk that nothing preloads.
 *   - **Build the actions lazily too.** They pull in the navigation tree, which the page
 *     has no other client-side use for.
 */
export function PaletteProvider(): React.JSX.Element | null {
  const [open, setOpen] = useState(false);
  const [Palette, setPalette] = useState<PaletteComponent | null>(null);
  const [actions, setActions] = useState<PaletteAction[]>([]);
  const [search, setSearch] = useState<((q: string) => Promise<PaletteSearchResult[]>) | null>(null);
  const requested = useRef(false);

  const router = useRouter();
  const pathname = usePathname();
  const { toggle } = useTheme();

  const navigate = useCallback(
    (href: string) => {
      router.push(href);
    },
    [router],
  );

  const openPalette = useCallback(() => {
    requested.current = true;
    setOpen(true);
  }, []);

  useShortcuts({ onOpenPalette: openPalette, navigate, toggleTheme: toggle });

  useEffect(() => {
    if (!open || Palette !== null) return;

    // Each of these is a separate async chunk. The component arrives first so the dialog
    // can paint; search follows, and the input is usable before it lands.
    void import("@osctf/ui/palette").then((m) => {
      setPalette(() => m.CommandPalette);
    });
    void import("./actions").then(({ buildActions }) => {
      setActions(buildActions({ navigate, toggleTheme: toggle, pathname, siteUrl }));
    });
    void loadSearch().then((fn) => {
      // Stored through a closure so React does not treat it as a state updater.
      setSearch(() => fn);
    });
  }, [open, Palette, navigate, toggle, pathname]);

  // Actions are rebuilt when the page changes so page-scoped commands stay correct.
  useEffect(() => {
    if (!requested.current) return;
    void import("./actions").then(({ buildActions }) => {
      setActions(buildActions({ navigate, toggleTheme: toggle, pathname, siteUrl }));
    });
  }, [pathname, navigate, toggle]);

  // Nothing renders — not even a closed dialog — until the reader asks for it.
  if (Palette === null) return null;

  return (
    <Palette
      open={open}
      onOpenChange={setOpen}
      actions={actions}
      onNavigate={navigate}
      placeholder="Search the documentation, jump to a page, or run a command…"
      {...(search === null ? {} : { search })}
    />
  );
}

async function loadSearch(): Promise<(query: string) => Promise<PaletteSearchResult[]>> {
  const [{ SearchIndex }, response] = await Promise.all([
    import("@osctf/agent"),
    fetch("/search-index.json"),
  ]);
  const documents = (await response.json()) as Parameters<typeof SearchIndex.build>[0];
  const index = await SearchIndex.build(documents);

  return async (query: string) => {
    const hits = await index.query(query);
    return hits.map((hit) => ({
      id: hit.id,
      title: hit.title,
      context: hit.context,
      href: hit.href,
      group: hit.group,
      ...(hit.excerpt === undefined ? {} : { excerpt: hit.excerpt }),
    }));
  };
}
