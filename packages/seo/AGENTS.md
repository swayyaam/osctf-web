# @osctf/seo

## Owns
Per-page `<title>`/description, canonical URLs, the JSON-LD builders, the sitemap and
robots payloads, and the Open Graph image templates.

## Must never import
- Anything in `apps/`.
- **A hostname.** Every absolute URL is built from a `siteUrl` passed in by the caller.
  There is no default, no fallback literal, and no `process.env` read in this package —
  which is what makes moving to a custom domain a deployment variable rather than a
  code change. `grep -rn "https://" packages/seo/src` should only match schema.org.

## How to add the next thing
A new structured-data type is one `JsonLdBuilder` class and one registration. Give it a
stable `@id` derived from the page's canonical URL — two pages claiming the same entity
is worse for an answer engine than neither page claiming it.
