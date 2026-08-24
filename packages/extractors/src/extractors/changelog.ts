import { Extractor } from "../base";
import type { SourceRepo } from "../repo";

const CHANGELOG = "CHANGELOG.md";

export interface ChangelogSection {
  readonly heading: string;
  readonly body: string;
}

export interface ChangelogRelease {
  /** `v0.2.4`, or `Unreleased`. */
  readonly version: string;
  /** Anchor slug, so every release is deep-linkable. */
  readonly slug: string;
  /** Text after the em dash in the heading, when there is one. */
  readonly title: string;
  /** True for the `## Unreleased` block — work on main, not in a release. */
  readonly unreleased: boolean;
  readonly sections: readonly ChangelogSection[];
  readonly line: number;
}

export interface ChangelogArtifact {
  readonly source: string;
  readonly releases: readonly ChangelogRelease[];
  readonly latest: string | null;
  readonly releaseCount: number;
}

const slugify = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * The release history, split by version heading.
 *
 * This is also where the site's feature-status vocabulary gets its evidence: a feature
 * named under a released version heading is `Shipped`, and one under `## Unreleased` is
 * `In progress`. Keeping the distinction mechanical is what stops the site describing
 * unbuilt work as if it exists — the platform's own changelog says of its AI-challenge
 * design, "No code — a design, not shipped functionality", and that sentence has to
 * survive being rendered.
 */
export class ChangelogExtractor extends Extractor<ChangelogArtifact> {
  readonly id = "changelog";
  readonly name = "Release history";
  readonly sources = [CHANGELOG];
  readonly output = "generated/changelog.json";

  async extract(repo: SourceRepo): Promise<ChangelogArtifact> {
    const lines = (await repo.read(CHANGELOG)).split("\n");
    const releases: ChangelogRelease[] = [];

    let current: {
      version: string;
      title: string;
      line: number;
      sections: { heading: string; body: string[] }[];
    } | null = null;

    const flush = (): void => {
      if (!current) return;
      releases.push({
        version: current.version,
        slug: slugify(current.version),
        title: current.title,
        unreleased: /^unreleased$/i.test(current.version),
        sections: current.sections.map((s) => ({
          heading: s.heading,
          body: s.body.join("\n").trim(),
        })),
        line: current.line,
      });
    };

    for (const [index, line] of lines.entries()) {

      const release = /^##\s+(?!#)(.+)$/.exec(line);
      if (release) {
        flush();
        const heading = (release[1] ?? "").trim();
        // `## v0.2.4 — Redis-unavailability hardening`
        const split = /^(\S+)\s+[—–-]\s+(.+)$/.exec(heading);
        current = {
          version: split ? (split[1] ?? heading) : heading,
          title: split ? (split[2] ?? "") : "",
          line: index + 1,
          sections: [{ heading: "", body: [] }],
        };
        continue;
      }

      if (!current) continue;

      const section = /^###\s+(.+)$/.exec(line);
      if (section) {
        current.sections.push({ heading: (section[1] ?? "").trim(), body: [] });
        continue;
      }

      current.sections[current.sections.length - 1]?.body.push(line);
    }
    flush();

    const released = releases.filter((r) => !r.unreleased);

    return {
      source: CHANGELOG,
      releases,
      latest: released[0]?.version ?? null,
      releaseCount: released.length,
    };
  }

  validate(result: ChangelogArtifact): void {
    const problems: string[] = [];

    if (result.releases.length === 0) {
      problems.push(`no version headings found in ${CHANGELOG}; the changelog page would be empty.`);
    }
    if (result.releaseCount === 0) {
      problems.push(
        `every heading in ${CHANGELOG} is Unreleased. The site derives "Shipped" from a released ` +
          `version heading, so nothing could be marked as shipped.`,
      );
    }

    const empty = result.releases.filter((r) =>
      r.sections.every((s) => s.body.trim() === "" && s.heading === ""),
    );
    if (empty.length > 0) {
      problems.push(`release(s) with no body: ${empty.map((r) => r.version).join(", ")}.`);
    }

    const slugs = result.releases.map((r) => r.slug);
    const duplicates = slugs.filter((s, i) => slugs.indexOf(s) !== i);
    if (duplicates.length > 0) {
      problems.push(
        `duplicate anchor slug(s): ${[...new Set(duplicates)].join(", ")}. Two releases would ` +
          `claim the same deep link.`,
      );
    }

    if (problems.length > 0) {
      throw new Error(
        `changelog: ${String(problems.length)} problem(s):\n  - ${problems.join("\n  - ")}`,
      );
    }
  }
}
