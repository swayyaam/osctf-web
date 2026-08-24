import type { NavTree } from "./nav";

/**
 * The navigation tree — DATA, not JSX.
 *
 * Adding a page to the site means adding a `NavLink` here. The sidebar, the
 * breadcrumbs, prev/next, the `[` and `]` shortcuts, `/llms.txt` and the sitemap all
 * read this one structure, so none of them can disagree about what exists.
 *
 * Sections render expanded. An accordion would hide the shape of the documentation to
 * reclaim vertical space nobody asked for, and cost a reader an interaction on every
 * navigation.
 */
export const siteNav: NavTree = {
  nodes: [
    {
      kind: "section",
      title: "Getting started",
      children: [
        { kind: "link", title: "Introduction", href: "/docs/introduction" },
        { kind: "link", title: "Quickstart", href: "/docs/quickstart" },
      ],
    },
  ],
};
