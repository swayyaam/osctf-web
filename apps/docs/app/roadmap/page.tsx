import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MdxPage } from "@/components/mdx-page";
import { pageMetadata } from "@/lib/metadata";
import { rootPages } from "@/lib/source";

const SLUG = ["roadmap"];

export function generateMetadata(): Metadata {
  const page = rootPages.getPage(SLUG);
  if (!page) notFound();
  return pageMetadata({
    path: "/roadmap",
    title: page.data.title,
    description: page.data.description ?? "",
  });
}

export default function RoadmapPage(): React.JSX.Element {
  const page = rootPages.getPage(SLUG);
  if (!page) notFound();

  const { body, toc, title, description, sourceFile } = page.data;

  return (
    <MdxPage
      href="/roadmap"
      title={title}
      description={description ?? ""}
      toc={toc}
      Body={body}
      {...(sourceFile === undefined ? {} : { sourceFile })}
    />
  );
}
