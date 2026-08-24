# OSCTF Web

The documentation website for [OSCTF](https://github.com/swayyaam/OSCTF), an
open-source CTF platform.

Content under `apps/docs/content/generated/` is synced from the platform repo and
committed here, so production builds need no network access, submodule, or token.

## Local development

```bash
pnpm install                    # install dependencies
pnpm sync --source ../OSCTF     # pull docs from a local platform checkout
pnpm dev                        # dev server
pnpm build                      # production build
```

The `sync` step is only needed when the platform docs have changed; the generated
content is already committed.
