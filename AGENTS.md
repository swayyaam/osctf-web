# OSCTF-web

The public documentation website for [OSCTF](https://github.com/swayyaam/OSCTF).

The site is a **renderer**, not a second copy of the documentation. Anything derivable
from the platform repository is extracted into a committed artifact under
`apps/docs/content/generated/`, so a production build is hermetic: no network, no
submodule, no token.

## Rule 0 — the source repo is the truth

Every technical claim on this site must be traceable to a file in the OSCTF repository.
Defaults, limits, environment variable names, endpoint paths and counts are **read, never
guessed**. If prose and source disagree, the source wins.

`/Users/swayammishra/Projects/OSCTF` is **read-only**. Another session may be editing it.
Nothing in this repo may write to it, and `SourceRepo` in `@osctf/extractors` exposes only
read, glob and exists so that stays true by construction.

Counts are computed, never typed. `docs/guides/authoring.md` in the platform repo says
"the eight bundled examples" while `examples/challenges/` contains eleven directories —
that is what typing a number does.

## Shipped vs. roadmap must never blur

Every feature the site names carries a status derived from the repository:

| Status | Evidence required |
|---|---|
| `Shipped` | under a released version heading in `CHANGELOG.md` |
| `In progress` | on `main`, under `## Unreleased` |
| `Design only` | a spec under `docs/` with no implementing code |
| `Roadmap` | named as a phase in `docs/project-desc.md`, unspecced |

## Layout

```
apps/docs/        Next.js app. THIN — routing and composition only.
packages/tokens/  colour, type, space, motion. The accent is sampled from public/logo.svg.
packages/ui/      presentational primitives + AppShell. Knows nothing about its consumer.
packages/content/ page model, ContentSource interface, navigation as DATA.
packages/extractors/ the sync pipeline: one class per generated artifact.
packages/agent/   llms.txt, markdown twins, search index, MCP tools.
packages/seo/     metadata + JSON-LD builders. Contains no hostname.
packages/registry/ the Registry primitive behind every "add a thing" seam.
```

Each package carries its own `AGENTS.md` saying what it owns, what it must never import,
and how to add the next thing. **Read that file before editing a package.**

## Rules that are enforced, not documented

| Rule | Enforced by |
|---|---|
| A package is reachable only through its public `index.ts` | `no-restricted-imports` |
| Colour is declared only in `packages/tokens` | `osctf/no-color-literals` + `scripts/check-design-invariants.mjs` |
| Primitives are never rethemed at a call site | `osctf/no-classname-on-primitives` |
| No hardcoded hostname anywhere | `scripts/check-design-invariants.mjs` |
| No gradient, no backdrop-filter, one shadow | `scripts/check-design-invariants.mjs --built` |
| Banned shadcn components are not installed | `scripts/check-design-invariants.mjs` |
| `packages/ui` does not know its consumer | `scripts/check-design-invariants.mjs` |
| Link and body text clear WCAG AA in both themes | `packages/tokens` tests |
| No palette, overlay or search code in a first load | `scripts/check-design-invariants.mjs --built` |
| Application JavaScript under 30 KB per page | `scripts/check-design-invariants.mjs --built` |
| The favicon is the same asset the accent was sampled from | `scripts/check-design-invariants.mjs` |
| Lighthouse 100 on four pages | `scripts/check-lighthouse.mjs` |

Run `pnpm check` before committing; `pnpm check:built` after a build. CI additionally runs
the Playwright suite and `pnpm lighthouse`, which fails unless `/`, `/docs/configuration`,
`/docs/install` and `/api` all score 100 on performance, accessibility, best practices and
SEO — a budget nobody enforces is a budget that has already been spent.

## The Content-Security-Policy, and what it does not do

`vercel.json` sets `script-src 'self' 'unsafe-inline'` and `style-src 'self' 'unsafe-inline'`.
That is weaker than the design wanted, and it is a measured conclusion rather than an
oversight:

- **Scripts.** Next's App Router streams the RSC payload through inline `<script>` tags whose
  contents are page-specific. A build of this site emits **755 distinct inline scripts across
  81 pages**, so a hash-based policy would need 755 hashes in the header. A nonce is the other
  option and forces every page to render dynamically, which loses static generation and the
  performance budget with it.
- **Styles.** Shiki emits `--shiki-light` / `--shiki-dark` custom properties as a `style`
  attribute on every highlighted token, which is how one pre-rendered code block serves both
  themes with no client JavaScript. There is no hash for a style attribute.

Everything that can be locked down is: `default-src 'self'`, no `object-src`, no
`base-uri`, no `form-action`, `frame-ancestors 'none'`, and no external origin permitted for
scripts, styles, fonts, images or connections. There are no third-party requests on any page,
so the policy has nothing to allow beyond this origin.

Removing `unsafe-inline` needs one of: Next serving the RSC payload without inline scripts,
or accepting dynamic rendering. Revisit if either changes.

## Commands

```bash
pnpm install
pnpm tokens                     # re-sample the accent from the logo, regenerate tokens.css
pnpm sync --source ../OSCTF     # extract the generated artifacts from a platform checkout
pnpm dev
pnpm build
pnpm check                      # typecheck + lint + test + design invariants
```

## Commits

Conventional commits (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`), matching the
platform repo: lowercase subject, and a body that explains the reasoning rather than
listing the diff. Push directly to `main`. Never force-push, never rewrite history.
