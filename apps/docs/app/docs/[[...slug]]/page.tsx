import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MdxPage } from "@/components/mdx-page";
import { pageMetadata } from "@/lib/metadata";
import { source } from "@/lib/source";

interface Params {
  params: Promise<{ slug?: string[] }>;
}

export function generateStaticParams(): { slug?: string[] }[] {
  return source.generateParams();
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const page = source.getPage((await params).slug);
  if (!page) notFound();
  return pageMetadata({
    path: page.url,
    title: page.data.title,
    description: page.data.description ?? "",
  });
}

/** Composition only: fetch the page and hand it to the shared frame. */
export default async function DocsPage({ params }: Params): Promise<React.JSX.Element> {
  const page = source.getPage((await params).slug);
  if (!page) notFound();

  const { body, toc, title, description, kind, status, sourceFile } = page.data;

  return (
    <MdxPage
      href={page.url}
      title={title}
      description={description ?? ""}
      toc={toc}
      Body={body}
      wide={kind === "reference-table" || kind === "api-operation"}
      {...(status === undefined ? {} : { status })}
      {...(sourceFile === undefined ? {} : { sourceFile })}
    />
  );
}
