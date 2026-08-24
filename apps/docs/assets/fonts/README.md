# Fonts

Two self-hosted variable faces, latin subset only. Nothing here is fetched at runtime:
there are no Google Fonts requests, no font CDN, and therefore no render-blocking
third-party connection on any page.

| File | Face | Source |
|---|---|---|
| `inter-latin-variable.woff2` | Inter Variable, weight axis, latin | `@fontsource-variable/inter@5.3.0`, `files/inter-latin-wght-normal.woff2` |
| `jetbrains-mono-latin-variable.woff2` | JetBrains Mono Variable, weight axis, latin | `@fontsource-variable/jetbrains-mono@5.3.0`, `files/jetbrains-mono-latin-wght-normal.woff2` |

Both are licensed under the SIL Open Font License 1.1.

Italics are deliberately absent. The design uses weight and monospace to carry
emphasis; a synthesised oblique on the rare `<em>` costs nothing and saves a second
network object on every page.
