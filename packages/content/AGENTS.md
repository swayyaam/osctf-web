# @osctf/content

## Owns
- The page model (`Page`, `PageRef`, `PageFrontmatter`, `Heading`, `PageKind`).
- `ContentSource` — the interface that says where content comes from, plus its
  implementations (`LocalRepoSource`, `GitRefSource`).
- The navigation tree, as **data**. `nav.ts` is edited to add a documentation page.
- Provenance (`SourceProvenance`, `sourceUrl`) and the feature-status vocabulary.

## Must never import
React, Next.js, or anything in `apps/`. This package is consumed by the docs site
today and by a dashboard later; if it knew about routing, that second consumer would
force a rewrite. It may import `@osctf/registry` and nothing else in the workspace.

## How to add the next thing
- **A documentation page:** add a `NavLink` to the tree in `nav.ts`. Do not touch a
  component — the sidebar, breadcrumbs, prev/next and `[`/`]` all read this tree.
- **A new sort of page:** add a value to `PAGE_KINDS`, then register a `PageRenderer`
  for it. The layout dispatches through the registry and has no branch on kind.
- **A new content backend:** implement `ContentSource`. Swapping `LocalRepoSource` for
  `GitRefSource` is a one-line change at the single construction site, which is the
  test that the interface is real.
