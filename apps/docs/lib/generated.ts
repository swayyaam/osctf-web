import type { SourceProvenance } from "@osctf/content";
import type {
  ChallengesArtifact,
  ChangelogArtifact,
  ConfigArtifact,
  DiagramArtifact,
  InvariantsArtifact,
  MetricsArtifact,
  OpenApiArtifact,
  PluginAbiArtifact,
  SchemaArtifact,
  SetupPromptArtifact,
} from "@osctf/extractors";

import challengesJson from "@/content/generated/challenges.json";
import changelogJson from "@/content/generated/changelog.json";
import configJson from "@/content/generated/config.json";
import diagramsJson from "@/content/generated/diagrams.json";
import invariantsJson from "@/content/generated/invariants.json";
import metricsJson from "@/content/generated/metrics.json";
import openapiJson from "@/content/generated/openapi.json";
import pluginAbiJson from "@/content/generated/plugin-abi.json";
import schemaJson from "@/content/generated/schema.json";
import setupPromptJson from "@/content/generated/setup-prompt.json";
import sourceJson from "@/content/generated/source.json";

/**
 * The typed read side of the sync artifacts.
 *
 * Every artifact is annotated with the type its EXTRACTOR declares, rather than the one
 * TypeScript infers from the current JSON. That distinction matters more than it looks: a
 * nullable field that happens to be non-null in today's data infers as non-nullable, and a
 * page written against that inference breaks silently the first time the data contains a
 * null. The declared type is the contract; the file is one instance of it.
 *
 * These are plain JSON imports, so the values are inlined at build time and no page does
 * any client-side fetching for content.
 */
export const provenance: SourceProvenance = sourceJson;

export const generated = {
  config: configJson as ConfigArtifact,
  schema: schemaJson as SchemaArtifact,
  openapi: openapiJson as OpenApiArtifact,
  metrics: metricsJson as MetricsArtifact,
  pluginAbi: pluginAbiJson as PluginAbiArtifact,
  challenges: challengesJson as ChallengesArtifact,
  changelog: changelogJson as ChangelogArtifact,
  diagrams: diagramsJson as DiagramArtifact,
  setupPrompt: setupPromptJson as SetupPromptArtifact,
  invariants: invariantsJson as InvariantsArtifact,
} as const;

/**
 * Counts, in one place, so a page interpolates a value instead of writing a digit. The
 * platform's own authoring guide says "the eight bundled examples" and there are eleven;
 * that is what typing one costs.
 */
export const counts = {
  configVariables: generated.config.variables.length,
  apiPaths: generated.openapi.pathCount,
  apiOperations: generated.openapi.operationCount,
  metrics: generated.metrics.metrics.length,
  exampleChallenges: generated.challenges.count,
  releases: generated.changelog.releaseCount,
  tables: generated.schema.tables.length,
  pluginServices: generated.pluginAbi.proto.services.length,
  diagrams: generated.diagrams.diagrams.length,
  invariants: generated.invariants.count,
} as const;

/** A diagram by the basename of its `.excalidraw` source, e.g. `00-overview`. */
export function diagram(name: string): DiagramArtifact["diagrams"][number] {
  const found = generated.diagrams.diagrams.find((d) => d.file === `diagrams/${name}.svg`);
  if (!found) {
    throw new Error(
      `no diagram "${name}". Available: ${generated.diagrams.diagrams.map((d) => d.file).join(", ")}. ` +
        `Run \`pnpm sync --source ../OSCTF\` if the platform added one.`,
    );
  }
  return found;
}

/** A configuration variable by name, so prose can quote a real default. */
export function configVar(name: string): ConfigArtifact["variables"][number] {
  const found = generated.config.variables.find((v) => v.name === name);
  if (!found) {
    throw new Error(
      `no configuration variable "${name}" in the synced config.json. Either it was renamed ` +
        `upstream or the page is referring to something that never existed.`,
    );
  }
  return found;
}
