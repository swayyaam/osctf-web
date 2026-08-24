import { AppShell } from "@osctf/ui";
import type { TOCItemType } from "fumadocs-core/server";
import type { FC } from "react";
import type { MDXProps } from "mdx/types";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { PageFooter } from "@/components/page-footer";
import { PrevNext } from "@/components/prev-next";
import { SiteHeader } from "@/components/site-header";
import { SiteNav } from "@/components/site-nav";
import { JsonLd } from "@/components/seo/json-ld";
import { StatusBadge } from "@/components/status-badge";
import { TableOfContents } from "@/components/table-of-contents";
import { mdxComponents } from "@/components/mdx";
import { PageActions } from "@/components/copy/page-actions";
import { buildCopyPayload } from "@osctf/agent";
import { agentProvenance, findPage } from "@/lib/corpus";
import { project, siteUrl } from "@/lib/site";
import { siteNav, trail } from "@osctf/content";
import type { FeatureStatus } from "@osctf/content";

export interface MdxPageProps {
  href: string;
  title: string;
  description: string;
  toc: readonly TOCItemType[];
  /** The compiled MDX body. `FC<MDXProps>` is what the loader hands back. */
  Body: FC<MDXProps>;
  status?: FeatureStatus;
  sourceFile?: string;
  /** Reference tables break the reading measure; prose keeps the 72ch cap. */
  wide?: boolean;
}

/**
 * One page frame, used by every route.
 *
 * It exists so a page at the site root and a page under /docs are the same object with a
 * different URL. Two frames would be two places for a heading level, a breadcrumb rule or
 * a footer to diverge, and the whole point of the design is that no two pages look
 * different for a reason nobody chose.
 */
export function MdxPage({
  href,
  title,
  description,
  toc,
  Body,
  status,
  sourceFile,
  wide = false,
}: MdxPageProps): React.JSX.Element {
  // Built here, on the server, so the `.` shortcut and the control copy the same bytes as
  // the page's own markdown twin — three implementations of "this page as text" would be
  // three chances to disagree.
  const page = findPage(href);
  const payloads =
    page === null
      ? null
      : {
          page: buildCopyPayload(page, { siteUrl, ...agentProvenance }),
          sourceUrl:
            page.sourceFile === undefined
              ? null
              : `${agentProvenance.repo}/blob/${agentProvenance.commit}/${page.sourceFile}`,
          url: `${siteUrl}${page.path}`,
        };

  const breadcrumbs = [
    { name: "Documentation", path: "/docs" },
    ...trail(siteNav.nodes, href).map((node) => ({
      name: node.title,
      path: node.kind === "link" ? node.href : (node.href ?? href),
    })),
  ];

  return (
    <AppShell
      header={<SiteHeader />}
      sidebar={<SiteNav />}
      aside={<TableOfContents items={toc} />}
      wide={wide}
      footer={<PageFooter {...(sourceFile === undefined ? {} : { sourceFile })} />}
    >
      <JsonLd
        page={{
          path: href,
          title,
          description,
          updated: agentProvenance.syncedAt,
          ...(sourceFile === undefined ? {} : { sourceFile }),
        }}
        project={{
          name: project.name,
          tagline: project.tagline,
          repo: project.repo,
          licence: project.licence,
        }}
        breadcrumbs={breadcrumbs}
        {...(sourceFile === undefined
          ? {}
          : { source: { repo: agentProvenance.repo, commit: agentProvenance.commit } })}
      />

      <Breadcrumbs href={href} />

      <div className="group/page flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {status ? <StatusBadge status={status} /> : null}
        {payloads === null ? null : <PageActions payloads={payloads} />}
      </div>
      {/*
        The description doubles as the page's self-contained answer to the question in its
        title — an answer engine should be able to quote it without the rest of the page.
      */}
      <p className="mt-2 text-muted-foreground">{description}</p>

      {/*
        A reference page opts out of the reading measure entirely. `.prose-osctf` caps at
        72ch, which is right for prose and wrong for a sixty-row table — the table's own
        `max-w-none` cannot escape a capped ancestor.
      */}
      <div className={wide ? "prose-osctf prose-osctf-wide mt-4" : "prose-osctf mt-8"}>
        <Body components={mdxComponents} />
      </div>

      <PrevNext href={href} />
    </AppShell>
  );
}
