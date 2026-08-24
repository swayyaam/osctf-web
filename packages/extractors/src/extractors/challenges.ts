import { parse as parseYaml } from "yaml";

import { Extractor } from "../base";
import type { SourceRepo } from "../repo";

const CHALLENGES = "examples/challenges/*/challenge.yaml";

export interface ExampleChallenge {
  readonly slug: string;
  readonly directory: string;
  readonly title: string;
  readonly category: string;
  readonly difficulty: string | null;
  readonly kind: string;
  readonly scoring: string;
  readonly instancing: string;
  readonly flagMode: string;
  readonly pointsInitial: number | null;
  readonly description: string;
  /** Every key the file sets, so the format page can show real-world usage per field. */
  readonly fields: Readonly<Record<string, unknown>>;
  /** Files beside `challenge.yaml`, e.g. a `src/` directory for a container challenge. */
  readonly hasSource: boolean;
}

export interface ChallengesArtifact {
  readonly source: string;
  readonly challenges: readonly ExampleChallenge[];
  /** Counted, never typed. The platform's own authoring guide says "eight"; there are eleven. */
  readonly count: number;
  /** Every distinct key seen across the examples, for the field reference. */
  readonly fieldsUsed: readonly string[];
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number | null => (typeof v === "number" ? v : null);

/**
 * The bundled example challenges.
 *
 * `count` exists so no page ever types the number. `docs/guides/authoring.md` in the
 * platform says "the eight bundled examples" and `examples/challenges/` contains
 * eleven directories — the prose was written when it was true and nothing told it
 * otherwise. A rendered count cannot drift that way.
 */
export class ChallengeExtractor extends Extractor<ChallengesArtifact> {
  readonly id = "challenges";
  readonly name = "Example challenges";
  readonly sources = [CHALLENGES];
  readonly output = "generated/challenges.json";

  async extract(repo: SourceRepo): Promise<ChallengesArtifact> {
    const paths = await repo.glob(CHALLENGES);
    const challenges: ExampleChallenge[] = [];

    for (const path of paths) {
      const raw = await repo.read(path);
      let parsed: unknown;
      try {
        parsed = parseYaml(raw);
      } catch (cause) {
        throw new Error(`${path} is not valid YAML`, { cause });
      }
      if (typeof parsed !== "object" || parsed === null) {
        throw new Error(`${path} did not parse to a mapping.`);
      }
      const fields = parsed as Record<string, unknown>;
      const directory = path.replace(/\/challenge\.yaml$/, "");

      challenges.push({
        slug: str(fields.slug),
        directory,
        title: str(fields.title),
        category: str(fields.category),
        difficulty: typeof fields.difficulty === "string" ? fields.difficulty : null,
        kind: str(fields.kind) || "standard",
        scoring: str(fields.scoring) || "dynamic",
        instancing: str(fields.instancing) || "shared",
        flagMode: str(fields.flag_mode) || "static",
        pointsInitial: num(fields.points_initial),
        description: str(fields.description).trim(),
        fields,
        hasSource: (await repo.glob(`${directory}/**`)).some((p) => !p.endsWith("challenge.yaml")),
      });
    }

    challenges.sort((a, b) => a.slug.localeCompare(b.slug));

    return {
      source: CHALLENGES,
      challenges,
      count: challenges.length,
      fieldsUsed: [...new Set(challenges.flatMap((c) => Object.keys(c.fields)))].sort(),
    };
  }

  validate(result: ChallengesArtifact): void {
    const problems: string[] = [];

    if (result.count === 0) {
      problems.push(
        `no example challenges found under ${CHALLENGES}. The examples page would render empty, ` +
          `which reads as "this platform ships no examples" rather than as a broken build.`,
      );
    }

    for (const challenge of result.challenges) {
      const where = `${challenge.directory}/challenge.yaml`;
      if (challenge.slug === "") problems.push(`${where} has no slug.`);
      if (challenge.title === "") problems.push(`${where} has no title.`);
      if (challenge.category === "") problems.push(`${where} has no category.`);
      if (challenge.description === "") {
        problems.push(`${where} has no description; the examples page has nothing to show.`);
      }
      // A container challenge without an image cannot be deployed, and an example that
      // cannot be deployed is worse than no example.
      if (challenge.kind === "container" && typeof challenge.fields.image !== "string") {
        problems.push(`${where} is kind: container but sets no image.`);
      }
    }

    const slugs = result.challenges.map((c) => c.slug);
    const duplicates = slugs.filter((s, i) => slugs.indexOf(s) !== i);
    if (duplicates.length > 0) {
      problems.push(`duplicate slug(s): ${[...new Set(duplicates)].join(", ")}.`);
    }

    if (problems.length > 0) {
      throw new Error(
        `challenges: ${String(problems.length)} problem(s):\n  - ${problems.join("\n  - ")}`,
      );
    }
  }
}
