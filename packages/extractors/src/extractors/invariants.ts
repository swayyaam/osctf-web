import { Extractor } from "../base";
import type { SourceRepo } from "../repo";

const INVARIANTS = "INVARIANTS.md";

export interface Invariant {
  /** The heading, which is the invariant stated as a sentence. */
  readonly title: string;
  /** Anchor slug, so each invariant is deep-linkable. */
  readonly slug: string;
  /** The prose beneath it, with the `Pinned by:` sentence removed. */
  readonly body: string;
  /**
   * The tests that enforce it, by name.
   *
   * This is the whole reason the page is worth publishing. An invariant with no enforcing
   * test is an intention; one with a named test is a property somebody can check. The
   * platform writes them inline as `*Pinned by:* \`pkg.TestName\``, and they are pulled
   * out here so the site can render the claim and its evidence side by side.
   */
  readonly pinnedBy: readonly string[];
  readonly line: number;
}

export interface InvariantsArtifact {
  readonly source: string;
  readonly invariants: readonly Invariant[];
  readonly count: number;
  /** Invariants with no named enforcing test. Rendered as such rather than hidden. */
  readonly unpinned: readonly string[];
}

/** Headings that frame the document rather than stating an invariant. */
const NOT_AN_INVARIANT = /^(keeping this honest|how to read this|what this is|scope)$/i;

const slugify = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");

export interface InvariantsExtractorOptions {
  /** Below this, the heading shape is assumed to have changed rather than the doc emptied. */
  readonly minInvariants?: number;
}

/**
 * The platform's invariants, each with the tests that enforce it.
 *
 * This extractor exists partly as a demonstration: adding a generated reference page is
 * one subclass, one line in `pipeline.ts`, and one route. Nothing else in the pipeline
 * changed to accommodate it.
 */
export class InvariantsExtractor extends Extractor<InvariantsArtifact> {
  readonly id = "invariants";
  readonly name = "Platform invariants";
  readonly sources = [INVARIANTS];
  readonly output = "generated/invariants.json";

  readonly #minInvariants: number;

  constructor(options: InvariantsExtractorOptions = {}) {
    super();
    this.#minInvariants = options.minInvariants ?? 6;
  }

  async extract(repo: SourceRepo): Promise<InvariantsArtifact> {
    const lines = (await repo.read(INVARIANTS)).split("\n");

    const invariants: Invariant[] = [];
    let current: { title: string; line: number; body: string[] } | null = null;
    let inFence = false;

    const flush = (): void => {
      if (!current) return;
      if (NOT_AN_INVARIANT.test(current.title)) {
        current = null;
        return;
      }
      const raw = current.body.join("\n").trim();

      // `*Pinned by:* \`a.TestOne\`, \`b.TestTwo\` and the soak suite.` — take the code
      // spans, which are the test identifiers, and drop the prose around them.
      const pinnedSentence = /\*Pinned by:\*([\s\S]*?)(?:\n\n|$)/i.exec(raw);
      const pinnedBy = pinnedSentence
        ? [...(pinnedSentence[1] ?? "").matchAll(/`([^`]+)`/g)].map((m) => (m[1] ?? "").trim())
        : [];

      invariants.push({
        title: current.title,
        slug: slugify(current.title),
        body: raw.replace(/\*Pinned by:\*[\s\S]*?(?:\n\n|$)/i, "").trim(),
        pinnedBy,
        line: current.line,
      });
      current = null;
    };

    for (const [index, line] of lines.entries()) {
      if (line.startsWith("```")) inFence = !inFence;

      const heading = inFence ? null : /^##\s+(?!#)(.+)$/.exec(line);
      if (heading) {
        flush();
        current = { title: (heading[1] ?? "").trim(), line: index + 1, body: [] };
        continue;
      }
      current?.body.push(line);
    }
    flush();

    return {
      source: INVARIANTS,
      invariants,
      count: invariants.length,
      unpinned: invariants.filter((i) => i.pinnedBy.length === 0).map((i) => i.title),
    };
  }

  validate(result: InvariantsArtifact): void {
    const problems: string[] = [];

    if (result.count < this.#minInvariants) {
      problems.push(
        `only ${String(result.count)} invariants parsed from ${INVARIANTS}, fewer than the ` +
          `${String(this.#minInvariants)} expected. The heading shape has probably changed.`,
      );
    }

    for (const invariant of result.invariants) {
      if (invariant.body.trim() === "") {
        problems.push(`"${invariant.title}" has no body; the page would show a bare heading.`);
      }
    }

    const slugs = result.invariants.map((i) => i.slug);
    const duplicates = slugs.filter((s, i) => slugs.indexOf(s) !== i);
    if (duplicates.length > 0) {
      problems.push(
        `duplicate anchor slug(s): ${[...new Set(duplicates)].join(", ")}. Two invariants ` +
          `would claim the same deep link.`,
      );
    }

    // An unpinned invariant is NOT a failure — it is a fact worth rendering, and the page
    // says so explicitly. Failing here would push the project toward deleting the honest
    // admission rather than writing the test.
    if (result.unpinned.length === result.count && result.count > 0) {
      problems.push(
        `no invariant names an enforcing test. The "Pinned by:" convention has probably ` +
          `changed shape, which would make the page render claims with no evidence.`,
      );
    }

    if (problems.length > 0) {
      throw new Error(
        `invariants: ${String(problems.length)} problem(s):\n  - ${problems.join("\n  - ")}`,
      );
    }
  }
}
