/**
 * The node-only half of @osctf/agent: everything that touches the filesystem.
 *
 * Separated from the main entry so the browser bundle can import `SearchIndex` without
 * pulling `node:fs` in behind it.
 */
export {
  type CorpusPage,
  type Heading,
  type ReferenceArtifacts,
  type ReferenceEntry,
  buildReferenceDocuments,
  buildSearchDocuments,
  referenceEntries,
  extractHeadings,
  readMdxDirectory,
  slugify,
  toPlainText,
} from "./corpus";
