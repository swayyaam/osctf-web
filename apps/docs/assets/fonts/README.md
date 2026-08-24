# Fonts

Two self-hosted faces. Nothing here is fetched at runtime: there are no Google Fonts
requests, no font CDN, and therefore no render-blocking third-party connection on any page —
which is also why the Content-Security-Policy can say `font-src 'self'` with no exception.

| File | Face | Ships to the browser | Source |
|---|---|---|---|
| `satoshi-variable.woff2` | Satoshi Variable, weight 300–900 | yes | [Fontshare](https://www.fontshare.com/fonts/satoshi), `Fonts/WEB/fonts/Satoshi-Variable.woff2` |
| `jetbrains-mono-latin-variable.woff2` | JetBrains Mono Variable, weight axis, latin | yes | `@fontsource-variable/jetbrains-mono@5.3.0` |
| `satoshi-regular.ttf`, `satoshi-bold.ttf` | Satoshi 400 and 700, static | **no** | the same Fontshare download |

## Why the two TTFs exist

They are read at build time by the Open Graph card routes and never sent to a browser.
Satori — what `next/og` renders with — cannot read `woff2`, and it wants static instances
rather than a variable font, so the cards need their own copies. They live in the function
bundle, not in any page's payload.

## Licences

Satoshi is under the **ITF Free Font License**, which permits self-hosting; the full text is
in `SATOSHI-LICENSE.txt` beside the files, as the licence requires. JetBrains Mono is under
the SIL Open Font License 1.1.

## No italics

Deliberate. Emphasis is carried by weight and by monospace; a synthesised oblique on the
rare `<em>` costs nothing and saves a second network object on every page.
