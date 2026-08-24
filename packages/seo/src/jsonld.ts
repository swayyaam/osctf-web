import { Registry } from "@osctf/registry";

/**
 * One builder class per schema.org type. A page declares which structured data it
 * carries; the builders produce it. No page assembles JSON-LD by hand, because a
 * hand-assembled `@id` is how two pages end up claiming to be the same entity.
 */
export type JsonLdNode = Record<string, unknown> & { readonly "@type": string };

export interface JsonLdContext {
  /** Absolute site origin, from the single `siteUrl` helper. Never a literal. */
  readonly siteUrl: string;
}

export interface JsonLdBuilder<Input> {
  readonly id: string;
  /** The schema.org type this emits, e.g. `TechArticle`. */
  readonly type: string;
  build(input: Input, context: JsonLdContext): JsonLdNode;
}

export function createJsonLdRegistry(): Registry<JsonLdBuilder<never>> {
  return new Registry<JsonLdBuilder<never>>("json-ld");
}

/** Serialises a graph for a single `<script type="application/ld+json">`. */
export function renderJsonLd(nodes: readonly JsonLdNode[]): string {
  const graph =
    nodes.length === 1
      ? { "@context": "https://schema.org", ...nodes[0] }
      : { "@context": "https://schema.org", "@graph": nodes };
  // `<` is escaped so the payload cannot terminate the surrounding script element.
  return JSON.stringify(graph).replace(/</g, "\\u003c");
}
