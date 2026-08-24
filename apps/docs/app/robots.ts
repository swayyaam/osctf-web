import { buildRobots } from "@osctf/seo";
import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/site";

/**
 * AI crawlers are allowed explicitly rather than by omission.
 *
 * The point of this site is to be cited. A documentation site that blocks the crawlers most
 * likely to answer a question about the software it documents has misunderstood what it is
 * for — and naming them puts the decision on the record rather than leaving it to a default.
 */
export default function robots(): MetadataRoute.Robots {
  return buildRobots(siteUrl);
}
