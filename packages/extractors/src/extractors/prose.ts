import { type ArtifactFile, Extractor } from "../base";
import type { SourceRepo } from "../repo";

/**
 * Prose copied verbatim out of the platform repository.
 *
 * The versioned build specifications, the guides, the threat model and the invariants
 * are already well-written documents; the site's job is to render them, not to
 * paraphrase them into a second version that drifts. They land under
 * `generated/prose/`, clearly marked as generated, with frontmatter recording the
 * source path and the commit — so a page can include one and stamp where it came from.
 *
 * They are deliberately NOT written into `content/docs/`, which holds pages authored
 * for this site. Mixing the two would make it impossible to tell, from a file's
 * location, whether editing it is useful or will be overwritten by the next sync.
 */
const ROOT_DOCS = [
  "README.md",
  "DESIGN.md",
  "SECURITY.md",
  "THREAT_MODEL.md",
  "INVARIANTS.md",
  "NOTICE",
];
const DOCS_TREE = "docs/**/*.md";

export interface ProseDocument {
  /** Path under the content root, e.g. `generated/prose/docs/guides/install.md`. */
  readonly file: string;
  /** Repo-relative source path. */
  readonly sourceFile: string;
  /** First `# ` heading, or the filename when the document has none. */
  readonly title: string;
  readonly bytes: number;
  readonly headings: number;
}

export interface ProseArtifact {
  readonly sources: readonly string[];
  readonly documents: readonly ProseDocument[];
  readonly totalBytes: number;
}

const PREFIX = "generated/prose";

const titleOf = (markdown: string, path: string): string =>
  /^#\s+(.+)$/m.exec(markdown)?.[1]?.trim() ?? (path.split("/").pop() ?? path);

/** YAML-safe single-quoted scalar. */
const q = (s: string): string => `'${s.replace(/'/g, "''")}'`;

export class ProseExtractor extends Extractor<ProseArtifact> {
  readonly id = "prose";
  readonly name = "Upstream prose";
  readonly sources = [DOCS_TREE, ...ROOT_DOCS];
  readonly output = "generated/prose.json";

  #copies = new Map<string, string>();

  async extract(repo: SourceRepo): Promise<ProseArtifact> {
    this.#copies = new Map();
    const documents: ProseDocument[] = [];

    const paths = [
      ...(await repo.glob(DOCS_TREE)),
      ...(await Promise.all(ROOT_DOCS.map(async (p) => ((await repo.exists(p)) ? p : null)))).filter(
        (p): p is string => p !== null,
      ),
    ].sort();

    for (const path of paths) {
      const markdown = await repo.read(path);
      const title = titleOf(markdown, path);
      const file = `${PREFIX}/${path}`;

      // Frontmatter records provenance on the document itself, so a page that includes
      // one cannot lose track of which commit its facts came from.
      const frontmatter = [
        "---",
        `title: ${q(title)}`,
        `sourceFile: ${q(path)}`,
        `sourceRepo: ${q(repo.remote)}`,
        `sourceCommit: ${q(repo.sha)}`,
        "generated: true",
        "---",
        "",
      ].join("\n");

      this.#copies.set(file, frontmatter + markdown);
      documents.push({
        file,
        sourceFile: path,
        title,
        bytes: Buffer.byteLength(markdown, "utf8"),
        headings: [...markdown.matchAll(/^#{1,6}\s+/gm)].length,
      });
    }

    return {
      sources: this.sources,
      documents,
      totalBytes: documents.reduce((sum, d) => sum + d.bytes, 0),
    };
  }

  override files(result: ProseArtifact): ArtifactFile[] {
    return [
      { path: this.output, contents: this.serialise(result) },
      ...[...this.#copies].map(([path, contents]) => ({ path, contents })),
    ];
  }

  validate(result: ProseArtifact): void {
    const problems: string[] = [];

    if (result.documents.length === 0) {
      problems.push(`no prose copied; ${DOCS_TREE} matched nothing.`);
    }

    // The documents the site makes pages out of must be present, or those pages would
    // render with a heading and nothing under it.
    const required = [
      "README.md",
      "THREAT_MODEL.md",
      "INVARIANTS.md",
      "SECURITY.md",
      "docs/guides/install.md",
      "docs/guides/authoring.md",
      "docs/guides/running-an-event.md",
      "docs/project-desc.md",
    ];
    const present = new Set(result.documents.map((d) => d.sourceFile));
    const missing = required.filter((r) => !present.has(r));
    if (missing.length > 0) {
      problems.push(
        `missing document(s) the site builds pages from: ${missing.join(", ")}. Those pages would ` +
          `render empty, which looks deliberate.`,
      );
    }

    const empty = result.documents.filter((d) => d.bytes < 32);
    if (empty.length > 0) {
      problems.push(`effectively empty document(s): ${empty.map((d) => d.sourceFile).join(", ")}.`);
    }

    if (problems.length > 0) {
      throw new Error(`prose: ${String(problems.length)} problem(s):\n  - ${problems.join("\n  - ")}`);
    }
  }
}

/**
 * Copies the OpenAPI document verbatim.
 *
 * The site renders the API reference from the parsed summary, but anyone generating a
 * client wants the specification itself, byte-for-byte. Re-serialising the parse would
 * silently drop comments, key order and anything the parser did not model.
 */
export class SpecCopyExtractor extends Extractor<{ bytes: number; source: string }> {
  readonly id = "openapi-spec";
  readonly name = "OpenAPI document (verbatim)";
  readonly sources = ["openapi/openapi.yaml"];
  readonly output = "generated/openapi.yaml";

  #contents = "";

  async extract(repo: SourceRepo): Promise<{ bytes: number; source: string }> {
    this.#contents = await repo.read("openapi/openapi.yaml");
    return { bytes: Buffer.byteLength(this.#contents, "utf8"), source: "openapi/openapi.yaml" };
  }

  override files(): ArtifactFile[] {
    return [{ path: this.output, contents: this.#contents }];
  }

  validate(result: { bytes: number }): void {
    if (result.bytes < 1024) {
      throw new Error(
        `openapi-spec: the copied document is only ${String(result.bytes)} bytes. The real one is ` +
          `around 90 KB, so this is a truncated or empty read.`,
      );
    }
  }
}
