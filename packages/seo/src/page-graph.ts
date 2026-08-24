import {
  BreadcrumbListBuilder,
  type BreadcrumbInput,
  type FaqInput,
  FaqPageBuilder,
  type HowToInput,
  HowToBuilder,
  type PageInput,
  type ProjectInput,
  SoftwareApplicationBuilder,
  SoftwareSourceCodeBuilder,
  TechArticleBuilder,
} from "./builders";
import { type JsonLdContext, type JsonLdNode, renderJsonLd } from "./jsonld";

/**
 * Assembles one page's structured data.
 *
 * A page declares what it IS — a landing page, an article, a set of steps, a set of
 * questions — and this decides which builders apply. Pages never assemble JSON-LD by hand,
 * because a hand-written `@id` is how two of them end up claiming to be the same thing.
 */
export interface PageGraphInput {
  readonly page: PageInput;
  readonly project: ProjectInput;
  readonly breadcrumbs: BreadcrumbInput["trail"];
  /** True only for the site root. */
  readonly isLanding?: boolean;
  /** Present when the page is genuinely a sequence of steps. */
  readonly steps?: HowToInput["steps"];
  /** Present when the page's headings are genuinely questions. */
  readonly questions?: FaqInput["questions"];
  /** Set when the page renders facts extracted from a file in the platform repository. */
  readonly source?: { readonly repo: string; readonly commit: string };
}

const BUILDERS = {
  software: new SoftwareApplicationBuilder(),
  article: new TechArticleBuilder(),
  howTo: new HowToBuilder(),
  faq: new FaqPageBuilder(),
  breadcrumbs: new BreadcrumbListBuilder(),
  sourceCode: new SoftwareSourceCodeBuilder(),
};

export function buildPageGraph(input: PageGraphInput, ctx: JsonLdContext): JsonLdNode[] {
  const nodes: JsonLdNode[] = [];

  if (input.isLanding === true) {
    nodes.push(BUILDERS.software.build(input.project, ctx));
    nodes.push({
      "@type": "WebSite",
      "@id": `${ctx.siteUrl}/#website`,
      name: `${input.project.name} documentation`,
      url: ctx.siteUrl,
      inLanguage: "en",
      about: { "@id": `${ctx.siteUrl}/#software` },
    });
  } else {
    nodes.push(BUILDERS.article.build(input.page, ctx));
  }

  if (input.steps && input.steps.length > 0) {
    nodes.push(BUILDERS.howTo.build({ ...input.page, steps: input.steps }, ctx));
  }
  if (input.questions && input.questions.length > 0) {
    nodes.push(BUILDERS.faq.build({ ...input.page, questions: input.questions }, ctx));
  }
  if (input.source && input.page.sourceFile !== undefined) {
    nodes.push(BUILDERS.sourceCode.build({ ...input.page, ...input.source }, ctx));
  }
  if (input.breadcrumbs.length > 0) {
    nodes.push(BUILDERS.breadcrumbs.build({ trail: input.breadcrumbs }, ctx));
  }

  return nodes;
}

export function renderPageGraph(input: PageGraphInput, ctx: JsonLdContext): string {
  return renderJsonLd(buildPageGraph(input, ctx));
}
