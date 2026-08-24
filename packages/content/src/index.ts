/**
 * @osctf/content — the page model, the navigation data, and the interface that says
 * where content comes from.
 *
 * Nothing here knows about React, Next.js, or the docs site's routing. That is
 * deliberate: when this workspace grows a dashboard, it reads the same model.
 */
export {
  type Heading,
  type Page,
  type PageFrontmatter,
  type PageKind,
  type PageRef,
  PAGE_KINDS,
  isPageKind,
} from "./page";

export {
  type ContentSource,
  PageNotFoundError,
  SourceUnavailableError,
} from "./source";

export {
  type SourceProvenance,
  type SourceRef,
  sourceUrl,
} from "./provenance";

export {
  type FeatureStatus,
  type StatusDefinition,
  FEATURE_STATUSES,
  STATUS_DEFINITIONS,
  isFeatureStatus,
} from "./status";

export {
  type NavLink,
  type NavNode,
  type NavSection,
  type NavTree,
  neighbours,
  readingOrder,
  trail,
  walkLinks,
} from "./nav";

export { type PageRenderer, createRendererRegistry } from "./renderers";

export { siteNav } from "./site-nav";

export {
  type Duration,
  compareOperations,
  configGroup,
  constraintSummary,
  groupBy,
  metricSubsystem,
  operationSlug,
  parseDuration,
} from "./reference";

export {
  type InlineBlock,
  type InlineToken,
  parseBlocks,
  parseInline,
} from "./inline-markdown";

export {
  type SizingInputs,
  type SizingLimits,
  type SizingResult,
  type SizingWarning,
  calculateSizing,
} from "./sizing";
