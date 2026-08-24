import { siteNav, walkLinks } from "@osctf/content";

import { rootPages, source } from "./source";

/**
 * Every link in the navigation tree must resolve to a page that exists.
 *
 * The tree is data, which is what makes adding a page cheap — and also what makes it
 * possible to add an entry for a page nobody wrote. A broken sidebar link is the kind of
 * thing that survives review and gets found by a reader, so it fails the build instead.
 *
 * Called from the sitemap, which every production build renders.
 */
export function assertNavigationResolves(): void {
  const known = new Set<string>([
    ...source.getPages().map((p) => p.url),
    ...rootPages.getPages().map((p) => p.url),
  ]);

  const broken = [...walkLinks(siteNav.nodes)].filter((link) => !known.has(link.href));
  if (broken.length === 0) return;

  throw new Error(
    `navigation: ${String(broken.length)} link(s) point at pages that do not exist:\n` +
      broken.map((l) => `  - ${l.href}  (${l.title})`).join("\n") +
      `\n\nEither write the page, or remove the entry from packages/content/src/site-nav.ts.`,
  );
}

/** Every page that exists, for the sitemap and the search index. */
export function allPages(): { href: string; title: string; description: string }[] {
  return [...source.getPages(), ...rootPages.getPages()].map((page) => ({
    href: page.url,
    title: page.data.title,
    description: page.data.description ?? "",
  }));
}
