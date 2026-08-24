# @osctf/ui

## Owns
Presentational primitives (the vanilla shadcn set, tokenised) and `AppShell`, the
three-column application frame.

## Must never import
- `@osctf/content`, `@osctf/agent`, `@osctf/seo`, or anything in `apps/`.
- Next.js. A component that imports `next/link` cannot be reused by a surface that is
  not a Next application.
- A colour. Every value comes from `@osctf/tokens` as a CSS custom property, and
  `osctf/no-color-literals` fails the build on a hex.

**This package must not know what it is presenting.** No component, prop, type or
string in here refers to reference material, guides, or any particular application —
`AppShell` takes `sidebar`, `aside`, `header` and `footer` as slots and renders
hairlines between them. That is the property that lets the next surface in this
workspace reuse the frame instead of forking it.

## How to add the next thing
- **A new look for an existing primitive is a NAMED VARIANT** in that component's `cva`
  definition. Never a class at a call site — `osctf/no-classname-on-primitives` enforces
  this everywhere except inside this package, which is where variants belong.
- **A thirteenth component is a decision, not a reflex.** The allowlist is twelve. Check
  first whether an allowlisted primitive or plain HTML covers the need; `card`, `toast`,
  `accordion`, `alert`, `avatar`, `skeleton` and friends are banned outright because
  each one contradicts a rule the design already settled.
- Overlays that pull in Radix must be dynamically imported by their consumer, so a
  content page ships none of it.
