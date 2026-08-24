/**
 * The node-only half of @osctf/agent: the one function that touches the filesystem, plus
 * the pure builders it feeds, re-exported for convenience.
 *
 * The split is what lets the browser bundle import `SearchIndex` without pulling `node:fs`
 * in behind it — a single import of the wrong module here put Node into every page that can
 * open the command palette.
 */
export { readMdxDirectory } from "./corpus";

export {
  type CorpusPage,
  type Heading,
  type ReferenceArtifacts,
  type ReferenceEntry,
  buildReferenceDocuments,
  buildSearchDocuments,
  extractHeadings,
  referenceEntries,
  slugify,
  toPlainText,
} from "./markdown";
