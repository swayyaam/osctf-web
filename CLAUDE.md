# Working notes

Read `AGENTS.md` first — it holds Rule 0, the module boundaries, and the list of
invariants that are lint-enforced rather than merely written down. Every package also
carries its own `AGENTS.md`; read that one before editing inside it.

## The three things most likely to trip you up

**1. `/Users/swayammishra/Projects/OSCTF` is read-only.** Another session edits it
concurrently. Read from it freely; never write, never `git` in it, never assume it is at
the commit you last saw.

**2. Never type a number that can be counted.** Counts of endpoints, metrics, config
variables and example challenges all move. Extract them. Two figures in the original
brief were already stale against `main` when this repo was scaffolded — `openapi.yaml`
had 44 paths and 54 operations, not 41 and 51, and the platform declares 38 Prometheus
metrics in one file, not 42 scattered across the tree.

**3. Tailwind scans plain text for class candidates.** This has bitten twice:

- The word "shadow" in a prose comment emitted the default `.shadow` utility. The shadow
  scales are now deleted outright in `globals.css` (`--shadow-*: initial`), so the
  constraint is enforced by the compiler. Prefer deleting a utility to trusting review.
- `@source "../content"` pulled in `content/generated/prose/` — ~580 KB of markdown copied
  from the platform — and the words "shadow" and "backdrop-filter" in that prose emitted
  both utilities. The directive now points at `content/docs` only. **Generated content is
  data to render, never a source of class names.**

Two things follow. First, workspace packages reach the app through a `node_modules`
symlink, which Tailwind's automatic detection skips — `globals.css` lists them with
`@source`, and omitting one is a **silent** failure (correct markup, no rules). Second,
Tailwind decomposes candidates on `-`, so `transition-colors` and `outline-ring` also
emit bare `.transition` and `.ring`. Those are inert and unavoidable;
`scripts/check-design-invariants.mjs` therefore tests for effects that would actually be
*drawn*, not for property names appearing anywhere in the stylesheet.

## Things that have already cost time

**A reference page's density is a layout problem, not a CSS-nicety problem.** A table that
truncates needs `table-fixed` and explicit column widths; under automatic layout a cell has
no definite width, so `truncate` never applies — long text either wraps to four lines or
squeezes its neighbours to nothing. Both were observed before the widths became explicit.

**`<p>` inside `<p>` is a hydration failure, not a cosmetic one.** MDX gives block children
their own paragraph, so a component that wraps `children` in one produces invalid HTML and
React refuses to hydrate the page.

**Functions cannot cross the server/client boundary.** A client table takes cells that were
already rendered on the server, not column `render` callbacks — which is better anyway,
since it keeps the formatting logic out of the browser bundle.

**Orama's `tolerance` suppresses exact hits** on long identifiers. Search runs exact first
and falls back to fuzzy; see `packages/agent/src/search.ts`.

**Do not use `next/dynamic` for something that should stay unloaded.** In the App Router its
chunk is added to the route manifest and preloaded. A plain `import()` inside an effect is
what actually defers.

**`@osctf/agent` is split in two on purpose.** `markdown.ts` is pure and reachable from the
main entry, which the browser imports for `SearchIndex`; `corpus.ts` touches `node:fs` and is
reachable only through `@osctf/agent/node`. One import of the wrong module put Node into
every page that can open the palette, and the build failed with `node:path` — which is the
good outcome, but the split is what stops it recurring.

**A `@theme` entry cannot reference itself.** `--font-sans: var(--font-satoshi), var(--font-sans)`
looks like "prepend to the existing stack" and is not: Tailwind drops it and leaves the
literal from `tokens.css`, which is a family name no browser has registered. The site
rendered in system-ui for weeks and looked close enough that nobody noticed. `globals.css`
now binds `--font-sans` to next/font's generated variable at `:root`, and an e2e test asserts
`document.fonts` reports the face as *loaded* — a computed `font-family` proves nothing,
because an unregistered name still computes.

**A barrel re-export drags client modules with it.** A `"use client"` module reached through
a package barrel becomes a client reference even for a server component that never renders
it. The palette lives at `@osctf/ui/palette` for that reason, not in the barrel.

## Before you commit

```bash
pnpm check
```

Commit messages: conventional prefix, lowercase subject, a body explaining the reasoning.
Authored and signed by Swayam Mishra alone — no co-author trailers, no generated-with
footers, no tooling credited anywhere in the repository.
