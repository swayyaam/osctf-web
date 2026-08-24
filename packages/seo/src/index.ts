/**
 * @osctf/seo — page metadata, structured data, and the Open Graph image templates.
 *
 * Every absolute URL this package emits comes from the `siteUrl` passed into it. The
 * package contains no hostname, so moving the site to a custom domain is a deployment
 * variable rather than a code change.
 */
export {
  type BreadcrumbInput,
  type FaqInput,
  type HowToInput,
  type PageInput,
  type ProjectInput,
  BreadcrumbListBuilder,
  FaqPageBuilder,
  HowToBuilder,
  SoftwareApplicationBuilder,
  SoftwareSourceCodeBuilder,
  TechArticleBuilder,
} from "./builders";

export { type PageGraphInput, buildPageGraph, renderPageGraph } from "./page-graph";

export {
  type RobotsPayload,
  type SitemapEntry,
  AI_CRAWLERS,
  buildRobots,
  changeFrequencyFor,
  priorityFor,
} from "./sitemap";

export {
  type JsonLdBuilder,
  type JsonLdContext,
  type JsonLdNode,
  createJsonLdRegistry,
  renderJsonLd,
} from "./jsonld";
