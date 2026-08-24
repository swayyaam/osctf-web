import type { Metadata } from "next";

import { siteUrl } from "./site";

/**
 * Per-page metadata, including the Open Graph card.
 *
 * The card URL carries a PATH rather than text, so the image route looks the title and
 * description up from the corpus and cannot be made to render arbitrary words on this
 * domain.
 */
export function pageMetadata(input: {
  path: string;
  title: string;
  description: string;
}): Metadata {
  const image = `${siteUrl}/api/og?path=${encodeURIComponent(input.path)}`;

  return {
    title: input.title,
    description: input.description,
    alternates: { canonical: input.path },
    openGraph: {
      type: "article",
      url: `${siteUrl}${input.path}`,
      title: input.title,
      description: input.description,
      images: [{ url: image, width: 1200, height: 630, alt: input.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      images: [image],
    },
  };
}
