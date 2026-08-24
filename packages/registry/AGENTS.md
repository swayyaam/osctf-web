# @osctf/registry

## Owns
One class: `Registry<T>`. Insertion-ordered, refuses silent duplicates, and names every
registered id when asked for one that is not.

Every "adding a thing should be one file" claim in this repo cashes out here — the
extractor pipeline, MCP tools, page renderers, palette actions and JSON-LD builders are
all `Registry` instances.

## Must never import
Anything, including other `@osctf/*` packages. It sits at the bottom of the graph beside
`@osctf/tokens`.

## How to add the next thing
Almost certainly you should not. This package is small on purpose: a registry that grows
features (priorities, lifecycle hooks, lazy loading) is one that call sites start
reaching into, which is exactly what registries exist to prevent. Put the behaviour in
the entries, not in the registry.
