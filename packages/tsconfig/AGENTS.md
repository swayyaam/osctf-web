# @osctf/tsconfig

## Owns
The three TypeScript configurations every workspace package extends: `base.json`
(strict, bundler resolution, no DOM), `library.json` (base + DOM + `react-jsx`),
`nextjs.json` (base + DOM + `preserve` JSX + the Next plugin).

## Must never import
Nothing. This package has no code and no dependencies.

## How to add the next thing
A new config is a new JSON file that `extends: "./base.json"` plus an entry in
`files`. Do not loosen `strict`, `noUncheckedIndexedAccess`, or
`exactOptionalPropertyTypes` in a leaf package — if a rule is wrong it is wrong
here, and changing it here makes the change reviewable in one diff.
