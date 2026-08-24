import { ExtractorRegistry } from "./registry";
import { ChallengeExtractor } from "./extractors/challenges";
import type { ConfigExtractorOptions } from "./extractors/config";
import type { InvariantsExtractorOptions } from "./extractors/invariants";
import type { MetricsExtractorOptions } from "./extractors/metrics";
import type { PluginAbiExtractorOptions } from "./extractors/plugin-abi";
import type { SchemaExtractorOptions } from "./extractors/schema";
import { ChangelogExtractor } from "./extractors/changelog";
import { ConfigExtractor } from "./extractors/config";
import { DiagramExtractor } from "./extractors/diagrams";
import { InvariantsExtractor } from "./extractors/invariants";
import { MetricsExtractor } from "./extractors/metrics";
import { OpenApiExtractor } from "./extractors/openapi";
import { PluginAbiExtractor } from "./extractors/plugin-abi";
import { ProseExtractor, SpecCopyExtractor } from "./extractors/prose";
import { SchemaExtractor } from "./extractors/schema";
import { SetupPromptExtractor } from "./extractors/setup-prompt";

export interface PipelineOptions {
  /**
   * Every option below describes the EXPECTED SHAPE of a particular source repository —
   * how many variables, tables and metrics it should have, which services it declares.
   *
   * That is data about a repo, not extractor logic. The defaults describe the real
   * platform, so production behaviour is unchanged; a test running against the fixture
   * supplies its own rather than failing because the fixture is legitimately smaller.
   */
  readonly config?: ConfigExtractorOptions;
  readonly schema?: SchemaExtractorOptions;
  readonly metrics?: MetricsExtractorOptions;
  readonly pluginAbi?: PluginAbiExtractorOptions;
  readonly invariants?: InvariantsExtractorOptions;
}

/**
 * The pipeline.
 *
 * THIS IS THE WHOLE EXTENSIBILITY SEAM. A new generated reference page is one new
 * `Extractor` subclass, one line here, and one route in the app. If adding one ever
 * needs a fourth edit, the seam has moved and should be moved back.
 *
 * Order is registration order, which is also the order the sync log prints. Cheap and
 * frequently-wrong extractors come first so a broken run says something useful quickly.
 */
export function createPipeline(options: PipelineOptions = {}): ExtractorRegistry {
  return new ExtractorRegistry()
    .register(new ConfigExtractor(options.config))
    .register(new SchemaExtractor(options.schema))
    .register(new OpenApiExtractor())
    .register(new SpecCopyExtractor())
    .register(new MetricsExtractor(options.metrics))
    .register(new PluginAbiExtractor(options.pluginAbi))
    .register(new ChallengeExtractor())
    .register(new ChangelogExtractor())
    .register(new InvariantsExtractor(options.invariants))
    .register(new SetupPromptExtractor())
    .register(new DiagramExtractor())
    .register(new ProseExtractor());
}

export {
  ChallengeExtractor,
  ChangelogExtractor,
  ConfigExtractor,
  DiagramExtractor,
  InvariantsExtractor,
  MetricsExtractor,
  OpenApiExtractor,
  PluginAbiExtractor,
  ProseExtractor,
  SchemaExtractor,
  SetupPromptExtractor,
  SpecCopyExtractor,
};
