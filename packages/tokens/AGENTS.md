# @osctf/tokens

## Owns
Every colour, type size, space unit, radius, shadow and duration in the workspace —
for this app and every future one. Two files are generated and committed:

- `src/generated/brand.json` — the accent **sampled from `public/logo.svg`**, never typed in.
- `tokens.css` — the custom properties, in the HSL-triplet form shadcn components read.

Regenerate both with `pnpm tokens` from the repo root.

## Must never import
Anything. Not `@osctf/ui`, not React, not a colour library. This package sits at the
bottom of the graph; if it depended on a sibling, the sibling could not use a token.

## How to add the next thing
- **A new colour is almost always the wrong answer.** The design allows one accent and
  three structural greys. Try a hairline or a weight change first.
- A genuinely new token: add it to `theme.ts` (colour) or `scalar.ts` (everything else),
  then `pnpm tokens`. Never write the value at a call site — `osctf/no-color-literals`
  will fail the build, which is the point.
- The accent for each theme is **chosen by search**, not by eye: `pickAccessibleStep`
  walks the generated scale for the first step clearing WCAG AA against that theme's
  background and throws if none does. A future logo change therefore fails the token
  build rather than shipping unreadable links.
