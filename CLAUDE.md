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

**3. Tailwind scans plain text for class candidates**, including comments in any file
covered by an `@source` directive. The word "shadow" in a prose comment was enough to
emit the default `.shadow` utility. The shadow scales are now deleted outright in
`globals.css` (`--shadow-*: initial`) so the constraint is enforced by the compiler; if
you add a design constraint, prefer deleting the utility to trusting review.

Related: workspace packages reach the app through a `node_modules` symlink, which
Tailwind's automatic source detection skips. `apps/docs/app/globals.css` lists them with
`@source`. Omitting one is a **silent** failure — correct markup, no rules.

## Before you commit

```bash
pnpm check
```

Commit messages: conventional prefix, lowercase subject, a body explaining the reasoning.
Authored and signed by Swayam Mishra alone — no co-author trailers, no generated-with
footers, no tooling credited anywhere in the repository.
