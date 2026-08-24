/**
 * @osctf/extractors — the sync pipeline.
 *
 * The site is a renderer, not a second copy of the documentation. Everything derivable
 * from the platform repository is extracted here into a committed artifact, so a
 * production build needs no network, no submodule and no token, and every documentation
 * change lands as a reviewable diff.
 */
export { Extractor, type ArtifactFile, type ExtractionResult } from "./base";
export { ExtractionFailure, ExtractorRegistry } from "./registry";
export { type SourceRepo, MissingSourceError } from "./repo";
export { LocalRepo } from "./repos/local";
export { GitRefRepo } from "./repos/git-ref";
export { createPipeline, type PipelineOptions } from "./pipeline";

export {
  type ConfigArtifact,
  type ConfigExtractorOptions,
  type EnvBaseline,
  ConfigExtractor,
  ENV_BASELINE,
} from "./extractors/config";
export { type SchemaArtifact, SchemaExtractor } from "./extractors/schema";
export { type MetricsArtifact, MetricsExtractor } from "./extractors/metrics";
export { type PluginAbiArtifact, PluginAbiExtractor } from "./extractors/plugin-abi";
export { type ChallengesArtifact, ChallengeExtractor } from "./extractors/challenges";
export { type OpenApiArtifact, OpenApiExtractor } from "./extractors/openapi";
export { type ChangelogArtifact, ChangelogExtractor } from "./extractors/changelog";
export {
  type InvariantsArtifact,
  type InvariantsExtractorOptions,
  InvariantsExtractor,
} from "./extractors/invariants";
export { type DiagramArtifact, DiagramExtractor } from "./extractors/diagrams";
export { type ProseArtifact, ProseExtractor, SpecCopyExtractor } from "./extractors/prose";
export { type SetupPromptArtifact, SetupPromptExtractor } from "./extractors/setup-prompt";

export { type ConfigVariable } from "./parse/go-config";
export { type GoMetric } from "./parse/go-metrics";
export { type ProtoFile, type ProtoService, type ProtoRpc } from "./parse/proto";
export { type SqlTable, type SqlColumn, type SqlConstraint } from "./parse/sql-replay";
