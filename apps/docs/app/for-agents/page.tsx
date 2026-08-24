import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MdxPage } from "@/components/mdx-page";
import { pageMetadata } from "@/lib/metadata";
import { rootPages } from "@/lib/source";

const SLUG = ["for-agents"];

export function generateMetadata(): Metadata {
  const page = rootPages.getPage(SLUG);
  if (!page) notFound();
  return pageMetadata({
    path: "/for-agents",
    title: page.data.title,
    description: page.data.description ?? "",
  });
}

export default function ForAgentsPage(): React.JSX.Element {
  const page = rootPages.getPage(SLUG);
  if (!page) notFound();

  const { body, toc, title, description } = page.data;

  return (
    <MdxPage href="/for-agents" title={title} description={description ?? ""} toc={toc} Body={body} />
  );
}
