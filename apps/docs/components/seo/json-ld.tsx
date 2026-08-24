import { type PageGraphInput, renderPageGraph } from "@osctf/seo";

import { siteUrl } from "@/lib/site";

/**
 * One `<script type="application/ld+json">` per page, holding the whole graph.
 *
 * The payload is escaped by the builder so it cannot terminate the surrounding element, and
 * every `@id` in it is derived from the page's canonical URL.
 */
export function JsonLd(props: PageGraphInput): React.JSX.Element {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: renderPageGraph(props, { siteUrl }) }}
    />
  );
}
