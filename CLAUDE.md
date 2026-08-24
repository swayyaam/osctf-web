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

## Before you commit

```bash
pnpm check
```

Commit messages: conventional prefix, lowercase subject, a body explaining the reasoning.
Authored and signed by Swayam Mishra alone — no co-author trailers, no generated-with
footers, no tooling credited anywhere in the repository.
