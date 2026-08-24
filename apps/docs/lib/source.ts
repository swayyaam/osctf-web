import { loader } from "fumadocs-core/source";

import { docs } from "@/.source";

/**
 * The fumadocs content source. `apps/docs` is thin by construction: this file wires the
 * MDX collection to a loader and exports it. Anything that parses, formats or
 * transforms belongs in a package.
 */
export const source = loader({
  baseUrl: "/docs",
  source: docs.toFumadocsSource(),
});
