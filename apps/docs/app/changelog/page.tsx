import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MdxPage } from "@/components/mdx-page";
import { pageMetadata } from "@/lib/metadata";
import { rootPages } from "@/lib/source";

const SLUG = ["changelog"];

export function generateMetadata(): Metadata {
  const page = rootPages.getPage(SLUG);
  if (!page) notFound();
  return pageMetadata({
    path: "/changelog",
    title: page.data.title,
    description: page.data.description ?? "",
  });
}

export default function ChangelogPage(): React.JSX.Element {
  const page = rootPages.getPage(SLUG);
  if (!page) notFound();

  const { body, toc, title, description, kind, sourceFile } = page.data;

  return (
    <MdxPage
      href="/changelog"
      title={title}
      description={description ?? ""}
      toc={toc}
      Body={body}
      wide={kind === "reference-table" || kind === "api-operation"}
      {...(sourceFile === undefined ? {} : { sourceFile })}
    />
  );
}
