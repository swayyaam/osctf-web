import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MdxPage } from "@/components/mdx-page";
import { rootPages } from "@/lib/source";

const SLUG = ["api"];

export function generateMetadata(): Metadata {
  const page = rootPages.getPage(SLUG);
  if (!page) notFound();
  return {
    title: page.data.title,
    description: page.data.description,
    alternates: { canonical: "/api" },
  };
}

export default function ApiPage(): React.JSX.Element {
  const page = rootPages.getPage(SLUG);
  if (!page) notFound();

  const { body, toc, title, description, kind, sourceFile } = page.data;

  return (
    <MdxPage
      href="/api"
      title={title}
      description={description ?? ""}
      toc={toc}
      Body={body}
      wide={kind === "reference-table" || kind === "api-operation"}
      {...(sourceFile === undefined ? {} : { sourceFile })}
    />
  );
}
