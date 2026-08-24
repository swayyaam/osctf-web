/**
 * @osctf/extractors — the sync pipeline.
 *
 * The site is a renderer, not a second copy of the documentation. Everything derivable
 * from the platform repository is extracted here into a committed artifact, so a
 * production build needs no network, no submodule and no token, and every documentation
 * change lands as a reviewable diff.
 */
export { Extractor, type ExtractionResult } from "./base";
export { ExtractionFailure, ExtractorRegistry } from "./registry";
export { type SourceRepo, MissingSourceError } from "./repo";
