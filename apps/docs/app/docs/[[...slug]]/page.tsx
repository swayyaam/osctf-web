import { AppShell } from "@osctf/ui";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { SiteNav } from "@/components/site-nav";
import { TableOfContents } from "@/components/table-of-contents";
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
  return {
    title: page.data.title,
    description: page.data.description,
    alternates: { canonical: page.url },
  };
}

/**
 * The route is composition only: fetch the page, hand its body to the renderer, and put
 * the shell's slots around it. Every transform this page needs already happened in a
 * package.
 */
export default async function DocsPage({ params }: Params): Promise<React.JSX.Element> {
  const page = source.getPage((await params).slug);
  if (!page) notFound();

  const { body: Body, toc } = page.data;

  return (
    <AppShell
      header={<SiteHeader />}
      sidebar={<SiteNav />}
      aside={<TableOfContents items={toc} />}
    >
      <h1 className="text-2xl font-semibold tracking-tight">{page.data.title}</h1>
      <p className="mt-2 text-muted-foreground">{page.data.description}</p>
      <div className="prose-osctf mt-8">
        <Body />
      </div>
    </AppShell>
  );
}
