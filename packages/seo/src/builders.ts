import type { JsonLdBuilder, JsonLdContext, JsonLdNode } from "./jsonld";

/**
 * One builder class per schema.org type.
 *
 * Every `@id` is derived from the page's canonical URL, so two pages cannot claim to be the
 * same entity — which is worse for an answer engine than neither page claiming anything.
 */

export interface PageInput {
  /** Site path with a leading slash. */
  readonly path: string;
  readonly title: string;
  readonly description: string;
  /** ISO date the facts were extracted. */
  readonly updated: string;
  /** Repo-relative path in the platform these facts came from. */
  readonly sourceFile?: string;
}

export interface ProjectInput {
  readonly name: string;
  readonly tagline: string;
  readonly repo: string;
  readonly licence: string;
}

export interface BreadcrumbInput {
  readonly trail: readonly { name: string; path: string }[];
}

export interface HowToInput extends PageInput {
  readonly steps: readonly { name: string; text: string }[];
}

export interface FaqInput extends PageInput {
  readonly questions: readonly { question: string; answer: string }[];
}

const abs = (ctx: JsonLdContext, path: string): string => `${ctx.siteUrl}${path}`;

/**
 * The project itself, on the landing page.
 *
 * `SoftwareApplication` rather than `WebSite`: the thing being documented is software
 * somebody installs, and the properties an answer engine wants — licence, operating system,
 * that it costs nothing — only exist on that type.
 */
export class SoftwareApplicationBuilder implements JsonLdBuilder<ProjectInput> {
  readonly id = "software-application";
  readonly type = "SoftwareApplication";

  build(project: ProjectInput, ctx: JsonLdContext): JsonLdNode {
    return {
      "@type": "SoftwareApplication",
      "@id": `${ctx.siteUrl}/#software`,
      name: project.name,
      description: project.tagline,
      applicationCategory: "SecurityApplication",
      applicationSubCategory: "Capture the flag platform",
      // Linux only is the honest answer: the platform refuses container challenges where
      // it cannot verify per-team network isolation, which is every other host.
      operatingSystem: "Linux",
      url: ctx.siteUrl,
      codeRepository: project.repo,
      license: `https://spdx.org/licenses/${project.licence}.html`,
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    };
  }
}

/** A documentation page. */
export class TechArticleBuilder implements JsonLdBuilder<PageInput> {
  readonly id = "tech-article";
  readonly type = "TechArticle";

  build(page: PageInput, ctx: JsonLdContext): JsonLdNode {
    return {
      "@type": "TechArticle",
      "@id": `${abs(ctx, page.path)}#article`,
      headline: page.title,
      description: page.description,
      url: abs(ctx, page.path),
      dateModified: page.updated,
      inLanguage: "en",
      isPartOf: { "@type": "WebSite", "@id": `${ctx.siteUrl}/#website` },
      mainEntityOfPage: { "@type": "WebPage", "@id": abs(ctx, page.path) },
    };
  }
}

/** The install and quickstart pages, which are genuinely a sequence of steps. */
export class HowToBuilder implements JsonLdBuilder<HowToInput> {
  readonly id = "how-to";
  readonly type = "HowTo";

  build(page: HowToInput, ctx: JsonLdContext): JsonLdNode {
    return {
      "@type": "HowTo",
      "@id": `${abs(ctx, page.path)}#howto`,
      name: page.title,
      description: page.description,
      url: abs(ctx, page.path),
      dateModified: page.updated,
      step: page.steps.map((step, i) => ({
        "@type": "HowToStep",
        position: i + 1,
        name: step.name,
        text: step.text,
        url: `${abs(ctx, page.path)}#${slug(step.name)}`,
      })),
    };
  }
}

/** Pages whose headings are genuinely questions with answers beneath them. */
export class FaqPageBuilder implements JsonLdBuilder<FaqInput> {
  readonly id = "faq-page";
  readonly type = "FAQPage";

  build(page: FaqInput, ctx: JsonLdContext): JsonLdNode {
    return {
      "@type": "FAQPage",
      "@id": `${abs(ctx, page.path)}#faq`,
      mainEntity: page.questions.map((q) => ({
        "@type": "Question",
        name: q.question,
        acceptedAnswer: { "@type": "Answer", text: q.answer },
      })),
    };
  }
}

/** Where the reader is. Emitted on every page, because every page is somewhere. */
export class BreadcrumbListBuilder implements JsonLdBuilder<BreadcrumbInput> {
  readonly id = "breadcrumb-list";
  readonly type = "BreadcrumbList";

  build(input: BreadcrumbInput, ctx: JsonLdContext): JsonLdNode {
    return {
      "@type": "BreadcrumbList",
      itemListElement: input.trail.map((crumb, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: crumb.name,
        item: abs(ctx, crumb.path),
      })),
    };
  }
}

/**
 * The source file a generated page was extracted from.
 *
 * Only emitted where there IS one. A page that claims to describe source code it cannot
 * point at is making a claim it cannot support, which is the same standard the rest of the
 * site holds itself to.
 */
export class SoftwareSourceCodeBuilder implements JsonLdBuilder<PageInput & { repo: string; commit: string }> {
  readonly id = "software-source-code";
  readonly type = "SoftwareSourceCode";

  build(page: PageInput & { repo: string; commit: string }, ctx: JsonLdContext): JsonLdNode {
    return {
      "@type": "SoftwareSourceCode",
      "@id": `${abs(ctx, page.path)}#source`,
      name: page.sourceFile ?? page.title,
      description: page.description,
      codeRepository: page.repo,
      programmingLanguage: "Go",
      url: `${page.repo}/blob/${page.commit}/${page.sourceFile ?? ""}`,
      isPartOf: { "@type": "SoftwareApplication", "@id": `${ctx.siteUrl}/#software` },
    };
  }
}

function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
}
