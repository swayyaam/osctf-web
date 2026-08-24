import { type ArtifactFile, Extractor } from "../base";
import { type ExcalidrawScene, renderExcalidrawSvg } from "../parse/excalidraw";
import type { SourceRepo } from "../repo";

const SCENES = "docs/architecture/*.excalidraw";
/** The PNG exports. Read only to record how much weight the SVG path avoids shipping. */
const EXPORTS = "docs/public/*.png";

export interface DiagramArtifact {
  readonly source: string;
  readonly diagrams: readonly {
    /** Path the site serves it from, relative to the public root. */
    readonly file: string;
    /** Repo-relative `.excalidraw` it was rendered from. */
    readonly sourceFile: string;
    readonly title: string;
    readonly width: number;
    readonly height: number;
    readonly bytes: number;
    readonly elements: number;
  }[];
  /** Total bytes of the PNG exports that are NOT shipped, for the provenance note. */
  readonly pngBytesAvoided: number;
  readonly svgBytesTotal: number;
}

/** A file's declared title, taken from the largest text element in the scene. */
function sceneTitle(scene: ExcalidrawScene, fallback: string): string {
  const texts = scene.elements.filter((e) => e.type === "text" && e.isDeleted !== true);
  const largest = texts.reduce<(typeof texts)[number] | null>(
    (best, el) => ((el.fontSize ?? 0) > (best?.fontSize ?? 0) ? el : best),
    null,
  );
  const text = largest?.text?.split("\n")[0]?.trim();
  return text !== undefined && text !== "" ? text : fallback;
}

const humanTitle = (path: string): string =>
  (path.split("/").pop() ?? path)
    .replace(/\.excalidraw$/, "")
    .replace(/^\d+-/, "")
    .replace(/-/g, " ")
    .replace(/^./, (c) => c.toUpperCase());

/**
 * Renders the architecture diagrams to SVG.
 *
 * The platform also exports these as PNGs, and those are the wrong asset to ship: five
 * files, around 2.2 MB each, 11.6 MB in total. The SVGs come to roughly 120 KB for all
 * five, stay sharp at any zoom, and follow the page's theme because their neutral
 * strokes are re-expressed as `currentColor` (see `parse/excalidraw.ts`).
 *
 * The PNGs are measured but never copied, and the artifact records what was avoided so
 * the number in the docs is a fact rather than a claim.
 */
export class DiagramExtractor extends Extractor<DiagramArtifact> {
  readonly id = "diagrams";
  readonly name = "Architecture diagrams";
  readonly sources = [SCENES, EXPORTS];
  readonly output = "generated/diagrams.json";

  /** Rendered SVGs go to the public root, not the content root. */
  static readonly PUBLIC_PREFIX = "diagrams";
  /** Nothing served may exceed this; a diagram heavier than the page defeats the point. */
  static readonly MAX_BYTES = 150 * 1024;

  #rendered = new Map<string, string>();

  async extract(repo: SourceRepo): Promise<DiagramArtifact> {
    const paths = await repo.glob(SCENES);
    this.#rendered = new Map();

    const diagrams: DiagramArtifact["diagrams"][number][] = [];
    for (const path of paths) {
      const raw = await repo.read(path);
      let scene: ExcalidrawScene;
      try {
        scene = JSON.parse(raw) as ExcalidrawScene;
      } catch (cause) {
        throw new Error(`${path} is not valid JSON`, { cause });
      }
      if (!Array.isArray(scene.elements)) {
        throw new Error(`${path} has no elements array; it is not an Excalidraw scene.`);
      }

      const name = (path.split("/").pop() ?? path).replace(/\.excalidraw$/, "");
      const title = sceneTitle(scene, humanTitle(path));
      const { svg, width, height, elements } = renderExcalidrawSvg(path, scene, title);

      const file = `${DiagramExtractor.PUBLIC_PREFIX}/${name}.svg`;
      this.#rendered.set(file, svg);
      diagrams.push({
        file,
        sourceFile: path,
        title,
        width,
        height,
        bytes: Buffer.byteLength(svg, "utf8"),
        elements,
      });
    }

    let pngBytesAvoided = 0;
    for (const png of await repo.glob(EXPORTS)) {
      pngBytesAvoided += (await repo.readBytes(png)).byteLength;
    }

    return {
      source: SCENES,
      diagrams,
      pngBytesAvoided,
      svgBytesTotal: diagrams.reduce((sum, d) => sum + d.bytes, 0),
    };
  }

  override files(result: DiagramArtifact): ArtifactFile[] {
    return [
      { path: this.output, contents: this.serialise(result) },
      ...[...this.#rendered].map(([path, contents]) => ({ path, contents })),
    ];
  }

  validate(result: DiagramArtifact): void {
    const problems: string[] = [];

    if (result.diagrams.length === 0) {
      problems.push(`no scenes found under ${SCENES}; the architecture pages would have no figures.`);
    }

    for (const diagram of result.diagrams) {
      if (diagram.bytes > DiagramExtractor.MAX_BYTES) {
        problems.push(
          `${diagram.file} is ${String(Math.round(diagram.bytes / 1024))} KB, over the ` +
            `${String(DiagramExtractor.MAX_BYTES / 1024)} KB ceiling. A diagram heavier than the ` +
            `page it illustrates defeats the reason for rendering SVG at all.`,
        );
      }
      if (diagram.elements === 0) {
        problems.push(`${diagram.sourceFile} rendered zero elements — the scene parsed but is empty.`);
      }
      if (diagram.width <= 1 || diagram.height <= 1) {
        problems.push(`${diagram.file} has no usable bounds (${String(diagram.width)}x${String(diagram.height)}).`);
      }
    }

    if (problems.length > 0) {
      throw new Error(`diagrams: ${String(problems.length)} problem(s):\n  - ${problems.join("\n  - ")}`);
    }
  }
}
