import type { SourceProvenance } from "@osctf/content";

import challenges from "@/content/generated/challenges.json";
import changelog from "@/content/generated/changelog.json";
import config from "@/content/generated/config.json";
import diagrams from "@/content/generated/diagrams.json";
import metrics from "@/content/generated/metrics.json";
import openapi from "@/content/generated/openapi.json";
import pluginAbi from "@/content/generated/plugin-abi.json";
import schema from "@/content/generated/schema.json";
import setupPrompt from "@/content/generated/setup-prompt.json";
import source from "@/content/generated/source.json";

/**
 * The typed read side of the sync artifacts.
 *
 * Every page that states a number imports it from here rather than typing it. That is the
 * whole reason the pipeline exists: the platform's own authoring guide says "the eight
 * bundled examples" while the directory holds eleven, and the brief this site was built
 * from said the API had 41 paths when it had 44.
 *
 * These are plain JSON imports, so the values are inlined at build time and no page does
 * any client-side fetching for content.
 */
export const provenance: SourceProvenance = source;

export const generated = {
  config,
  schema,
  openapi,
  metrics,
  pluginAbi,
  challenges,
  changelog,
  diagrams,
  setupPrompt,
} as const;

/**
 * Counts, in one place, so a page interpolates a value instead of writing a digit.
 * `osctf/no-magic-counts` does not exist as a lint rule; this is the discipline instead.
 */
export const counts = {
  configVariables: config.variables.length,
  apiPaths: openapi.pathCount,
  apiOperations: openapi.operationCount,
  metrics: metrics.metrics.length,
  exampleChallenges: challenges.count,
  releases: changelog.releaseCount,
  tables: schema.tables.length,
  pluginServices: pluginAbi.proto.services.length,
  diagrams: diagrams.diagrams.length,
} as const;

/** A diagram by the basename of its `.excalidraw` source, e.g. `00-overview`. */
export function diagram(name: string): (typeof diagrams.diagrams)[number] {
  const found = diagrams.diagrams.find((d) => d.file === `diagrams/${name}.svg`);
  if (!found) {
    throw new Error(
      `no diagram "${name}". Available: ${diagrams.diagrams.map((d) => d.file).join(", ")}. ` +
        `Run \`pnpm sync --source ../OSCTF\` if the platform added one.`,
    );
  }
  return found;
}

/** A configuration variable by name, so prose can quote a real default. */
export function configVar(name: string): (typeof config.variables)[number] {
  const found = config.variables.find((v) => v.name === name);
  if (!found) {
    throw new Error(
      `no configuration variable "${name}" in the synced config.json. Either it was renamed ` +
        `upstream or the page is referring to something that never existed.`,
    );
  }
  return found;
}
