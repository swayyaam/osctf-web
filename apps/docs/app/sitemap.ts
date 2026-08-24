import { changeFrequencyFor, priorityFor } from "@osctf/seo";
import type { MetadataRoute } from "next";

import { assertNavigationResolves } from "@/lib/nav-check";
import { sitePages } from "@/lib/corpus";
import { provenance } from "@/lib/generated";
import { siteUrl } from "@/lib/site";

/**
 * Every page, with the commit date as its last-modified.
 *
 * The sync date is the honest answer: a generated page's facts are exactly as old as the
 * commit they were extracted from, and a build timestamp would claim freshness the content
 * does not have.
 *
 * This is also where the navigation check runs on every build, so a sidebar entry pointing
 * at a page nobody wrote fails here.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  assertNavigationResolves();
  const lastModified = new Date(provenance.syncedAt);

  return sitePages().map((page) => ({
    url: `${siteUrl}${page.path}`,
    lastModified,
    changeFrequency: changeFrequencyFor(page.sourceFile !== undefined),
    priority: priorityFor(page.path),
  }));
}
