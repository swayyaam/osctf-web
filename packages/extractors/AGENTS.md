# @osctf/extractors

## Owns
The sync pipeline: `Extractor<T>` (the base class), `ExtractorRegistry` (runs them and
aggregates every failure into one report), and `SourceRepo` (the read-only view of the
platform checkout).

## Must never import
- Anything in `apps/`, React, or Next.js.
- **Anything that can write to the source repository.** `SourceRepo` exposes read, glob
  and exists, and nothing else. The OSCTF checkout is edited by other people while this
  runs.
- Go tooling. This package extracts by parsing text; the web repo holds no Go toolchain
  and no copied Go source.

## How to add the next thing
A new generated reference page is:

1. A new `Extractor` subclass in `src/extractors/`.
2. One `register()` line in the pipeline's registry.
3. One route in `apps/docs`.

Nothing else. If a change needs a fourth edit, the seam is in the wrong place.

Two rules for writing one:

- **`validate()` must fail on the empty case.** An extractor that returns zero rows
  because a struct tag changed shape produces a blank reference page, and a blank page
  looks deliberate. Assert a plausible lower bound.
- **Never short-circuit.** The registry collects failures rather than throwing on the
  first, mirroring `internal/config/config.go`, which reports every invalid variable at
  once. Fixing three problems should be one run, not three.
