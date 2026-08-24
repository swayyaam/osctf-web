# @osctf/extractors

## Owns
The sync pipeline: `Extractor<T>` (the base class), `ExtractorRegistry` (runs them all
and aggregates every failure into one report), `SourceRepo` (the read-only view of the
platform), and eleven concrete extractors.

`src/parse/` holds the parsers, which are pure functions over text and carry most of
this package's risk. `src/repos/` holds the three `SourceRepo` implementations.

## Must never import
- Anything in `apps/`, React, or Next.js.
- **Anything that can write to the source repository.** `SourceRepo` exposes `read`,
  `readBytes`, `exists` and `glob`, and nothing else. The platform checkout is edited by
  other people while a sync runs.
- Go tooling. This package extracts by parsing text; the web repo holds no Go toolchain
  and no copied Go source.
- **A hostname.** The setup prompt emits `{{SITE}}` and the site substitutes it, so no
  artifact contains a URL that a domain change would invalidate.

## How to add the next thing
A new generated reference page is:

1. A new `Extractor` subclass in `src/extractors/`.
2. One `register()` line in `src/pipeline.ts`.
3. One route in `apps/docs`.

Nothing else. If a change needs a fourth edit, the seam has moved and should be moved back.

## Rules for writing one

**`validate()` must fail on the empty case.** An extractor that returns zero rows because
a struct tag changed shape produces a blank reference page, and a blank page looks
deliberate. Assert a plausible lower bound.

**Expectations about a source repo are DATA, not logic.** How many variables `config.go`
should have, which services the proto declares, how many gaps are tolerated between
`config.go` and `.env.example` — all of it is injected through the extractor's options,
defaulting to the real platform. That is what lets the tests run against a fixture that
is legitimately much smaller.

**Never short-circuit.** The registry collects failures rather than throwing on the
first, mirroring `internal/config/config.go`, which reports every invalid variable at
once. Fixing three problems should be one run, not three.

**Output must be byte-stable.** Sort everything. `pnpm sync --check` compares bytes, and
a set iteration order that varies turns the drift guard into noise.

## Things that have already gone wrong here

- **Grepping migrations gives the wrong schema.** They are goose files: everything after
  `-- +goose Down` is the rollback, and constraints are dropped and re-added across
  files. `0002`'s Down section restores an old host-port range, and `0007` drops
  `challenges_scoring_check` for good. `parse/sql-replay.ts` replays Up sections in order
  and collects any statement it does not understand, which then fails the sync.
- **Postgres auto-names an inline column check `<table>_<column>_check`,** and later
  migrations drop them by that generated name. Dropping only from the named-constraint
  map leaves a constraint published that the database does not have.
- **A grep for `"osctf_` finds more than metrics** — cookie names and test token
  fixtures among them. `parse/go-metrics.ts` matches `prometheus.NewXxx` declarations.
- **A trailing `//` comment after a single-line proto message** made the scan treat the
  declaration as multi-line, silently swallowing the next message whole.

## Testing
`test/fixtures/repo/` is a miniature platform checkout, committed. Tests read it through
`FixtureRepo` — a third `SourceRepo` with no git history at all, which is the cheapest
proof that the interface is real. **No test may read the actual OSCTF checkout:** it is
edited by other people, so such a test would fail and pass for reasons unrelated to this
repository.
