# @osctf/eslint-config

## Owns
The workspace lint contract, including three invariants that are enforced rather
than documented:

| Invariant | Rule |
|---|---|
| A package is reachable only through its public `index.ts` | `no-restricted-imports` (`boundaryRules`) |
| Colour is declared only in `@osctf/tokens` | `osctf/no-color-literals` |
| Shared primitives are never rethemed at a call site | `osctf/no-classname-on-primitives` |

## Must never import
Any other `@osctf/*` package. Lint config sits below everything and depends on
nothing in this repo, or `pnpm lint` cannot run until the workspace builds.

## How to add the next thing
A new invariant is a new file in `rules/`, an entry in `rules/index.js`, and one
line in `index.js` (or `react.js` for a JSX-only rule). Write the rule rather than
writing the convention down: `packages/ui` is exempt from
`no-classname-on-primitives` because that is where variants are defined, and that
exemption lives in `react.js`, not in a reviewer's head.

The CSS half of the colour invariant cannot be seen by ESLint. It is checked by
`scripts/check-design-invariants.mjs`, which also asserts the compiled stylesheet
contains no `linear-gradient`, no `backdrop-filter`, and exactly one shadow token.
