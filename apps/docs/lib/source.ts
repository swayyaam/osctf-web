import { loader } from "fumadocs-core/source";

import { docs, pages } from "@/.source";

/**
 * The two content sources. `apps/docs` is thin by construction: this file wires the MDX
 * collections to loaders and exports them. Anything that parses, formats or transforms
 * belongs in a package.
 */
export const source = loader({
  baseUrl: "/docs",
  source: docs.toFumadocsSource(),
});

/** Pages at the site root — the roadmap, and later the API reference and changelog. */
export const rootPages = loader({
  baseUrl: "/",
  source: pages.toFumadocsSource(),
});
