/**
 * Renders an `.excalidraw` scene to SVG.
 *
 * `docs/public/` holds the same five diagrams as PNGs totalling 11.6 MB — around 2.2 MB
 * each, which spends the whole performance budget before a single word of prose loads.
 * The `.excalidraw` sources are 493 KB for all five, and they are vector.
 *
 * This does not use `@excalidraw/excalidraw`'s export API, which needs a DOM and drags a
 * very large dependency into a build that otherwise has none. The five scenes contain
 * exactly three element types — rectangle, arrow, text — so rendering them directly is
 * a couple of hundred lines and produces cleaner output. An element type this does not
 * know is a hard error rather than a silently missing box.
 *
 * Two deliberate departures from Excalidraw's own rendering:
 *
 *   - **Roughness is ignored.** The hand-drawn stroke is a style choice that fights a
 *     documentation site built out of hairlines, and it triples the path data.
 *   - **Neutral colours become `currentColor`.** Every grey in the source palette is
 *     re-expressed as the page's own text colour at a derived opacity, so one asset is
 *     legible in both themes instead of needing a second export. Accent colours are
 *     preserved as authored, since they carry meaning.
 */

export interface ExcalidrawElement {
  readonly type: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly angle?: number;
  readonly strokeColor?: string;
  readonly backgroundColor?: string;
  readonly fillStyle?: string;
  readonly strokeWidth?: number;
  readonly strokeStyle?: string;
  readonly opacity?: number;
  readonly roundness?: { type: number } | null;
  readonly isDeleted?: boolean;
  readonly points?: readonly (readonly number[])[];
  readonly startArrowhead?: string | null;
  readonly endArrowhead?: string | null;
  readonly text?: string;
  readonly fontSize?: number;
  readonly textAlign?: string;
  readonly verticalAlign?: string;
  readonly lineHeight?: number;
}

export interface ExcalidrawScene {
  readonly elements: readonly ExcalidrawElement[];
}

export class UnsupportedElementError extends Error {
  constructor(
    readonly file: string,
    readonly elementType: string,
  ) {
    super(
      `${file}: the diagram contains a "${elementType}" element, which the SVG renderer does ` +
        `not handle. It would be dropped silently, so the sync fails instead — add support in ` +
        `parse/excalidraw.ts or simplify the diagram.`,
    );
    this.name = "UnsupportedElementError";
  }
}

const SUPPORTED = new Set(["rectangle", "arrow", "text"]);

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function parseColor(value: string | undefined): Rgb | null {
  if (value === undefined) return null;
  const raw = value.trim().toLowerCase();
  if (raw === "transparent" || raw === "none" || raw === "") return null;
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(raw);
  if (!hex) return null;
  const body = hex[1] ?? "";
  const full = body.length === 3 ? body.replace(/[0-9a-f]/g, (c) => c + c) : body;
  return {
    r: Number.parseInt(full.slice(0, 2), 16),
    g: Number.parseInt(full.slice(2, 4), 16),
    b: Number.parseInt(full.slice(4, 6), 16),
  };
}

/** Chroma, 0–255. A value at or below NEUTRAL_CHROMA is a grey. */
const chroma = ({ r, g, b }: Rgb): number => Math.max(r, g, b) - Math.min(r, g, b);
const lightness = ({ r, g, b }: Rgb): number => (Math.max(r, g, b) + Math.min(r, g, b)) / 2 / 255;
const NEUTRAL_CHROMA = 14;

const round = (n: number): number => Math.round(n * 100) / 100;

/**
 * A grey becomes the page's text colour at an opacity derived from how dark it was, so
 * the author's visual hierarchy survives the translation into a themeable asset.
 */
function strokePaint(value: string | undefined): { color: string; opacity: number } | null {
  const rgb = parseColor(value);
  if (rgb === null) return null;
  if (chroma(rgb) > NEUTRAL_CHROMA) return { color: value ?? "", opacity: 1 };
  const opacity = Math.min(1, Math.max(0.18, 1 - lightness(rgb) * 0.92));
  return { color: "currentColor", opacity: round(opacity) };
}

function fillPaint(value: string | undefined): { color: string; opacity: number } | null {
  const rgb = parseColor(value);
  if (rgb === null) return null;
  if (chroma(rgb) > NEUTRAL_CHROMA) {
    // Pastel accents are authored for a white page; at reduced opacity they read as a
    // tint on either background rather than as a bright block on a dark one.
    return { color: value ?? "", opacity: 0.32 };
  }
  const opacity = round((1 - lightness(rgb)) * 0.7);
  return opacity <= 0.005 ? null : { color: "currentColor", opacity };
}

const DASH: Record<string, string | null> = {
  solid: null,
  dashed: "8 4",
  dotted: "2 4",
};

const escapeXml = (s: string): string =>
  s.replace(/[<>&"']/g, (c) =>
    c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === "&" ? "&amp;" : c === '"' ? "&quot;" : "&apos;",
  );

/** Excalidraw's adaptive corner radius. */
function cornerRadius(el: ExcalidrawElement): number {
  if (!el.roundness) return 0;
  return round(Math.min(Math.min(Math.abs(el.width), Math.abs(el.height)) * 0.25, 32));
}

function transform(el: ExcalidrawElement): string {
  const angle = el.angle ?? 0;
  if (angle === 0) return "";
  const cx = round(el.x + el.width / 2);
  const cy = round(el.y + el.height / 2);
  return ` transform="rotate(${String(round((angle * 180) / Math.PI))} ${String(cx)} ${String(cy)})"`;
}

function renderRectangle(el: ExcalidrawElement): string {
  const stroke = strokePaint(el.strokeColor);
  const fill = fillPaint(el.backgroundColor);
  const r = cornerRadius(el);
  const dash = DASH[el.strokeStyle ?? "solid"];
  const parts = [
    `x="${String(round(el.x))}"`,
    `y="${String(round(el.y))}"`,
    `width="${String(round(el.width))}"`,
    `height="${String(round(el.height))}"`,
    r > 0 ? `rx="${String(r)}"` : "",
    fill ? `fill="${fill.color}" fill-opacity="${String(fill.opacity)}"` : `fill="none"`,
    stroke
      ? `stroke="${stroke.color}" stroke-opacity="${String(stroke.opacity)}" stroke-width="${String(el.strokeWidth ?? 1)}"`
      : `stroke="none"`,
    dash ? `stroke-dasharray="${dash}"` : "",
  ].filter(Boolean);
  return `<rect ${parts.join(" ")}${transform(el)}/>`;
}

function renderArrow(el: ExcalidrawElement): string {
  const points = (el.points ?? []).map((p) => [el.x + (p[0] ?? 0), el.y + (p[1] ?? 0)] as const);
  if (points.length < 2) return "";
  const stroke = strokePaint(el.strokeColor) ?? { color: "currentColor", opacity: 1 };
  const width = el.strokeWidth ?? 1;
  const dash = DASH[el.strokeStyle ?? "solid"];
  const d = points
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${String(round(x))} ${String(round(y))}`)
    .join(" ");

  const head = (from: readonly [number, number], to: readonly [number, number]): string => {
    const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
    const size = 6 + width * 2;
    const spread = 0.42;
    const wing = (sign: number): string => {
      const a = angle + Math.PI + sign * spread;
      return `${String(round(to[0] + Math.cos(a) * size))} ${String(round(to[1] + Math.sin(a) * size))}`;
    };
    return `<path d="M${wing(1)} L${String(round(to[0]))} ${String(round(to[1]))} L${wing(-1)}" fill="none" stroke="${stroke.color}" stroke-opacity="${String(stroke.opacity)}" stroke-width="${String(width)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  };

  // Destructured rather than indexed: the length guard above already proved there are
  // at least two, and an assertion would hide it if that guard ever moved.
  const [first, second] = points;
  const [penultimate, last] = points.slice(-2);
  if (!first || !second || !penultimate || !last) return "";

  return [
    `<path d="${d}" fill="none" stroke="${stroke.color}" stroke-opacity="${String(stroke.opacity)}" stroke-width="${String(width)}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`,
    el.endArrowhead === "arrow" ? head(penultimate, last) : "",
    el.startArrowhead === "arrow" ? head(second, first) : "",
  ]
    .filter(Boolean)
    .join("");
}

function renderText(el: ExcalidrawElement): string {
  const body = el.text ?? "";
  if (body.trim() === "") return "";
  const fill = strokePaint(el.strokeColor) ?? { color: "currentColor", opacity: 1 };
  const size = el.fontSize ?? 16;
  const lh = (el.lineHeight ?? 1.25) * size;
  const align = el.textAlign ?? "left";
  const anchor = align === "center" ? "middle" : align === "right" ? "end" : "start";
  const x = round(align === "center" ? el.x + el.width / 2 : align === "right" ? el.x + el.width : el.x);

  const lines = body.split("\n");
  const spans = lines
    .map(
      (line, i) =>
        `<tspan x="${String(x)}" y="${String(round(el.y + size * 0.82 + i * lh))}">${escapeXml(line)}</tspan>`,
    )
    .join("");

  return `<text font-size="${String(size)}" text-anchor="${anchor}" fill="${fill.color}" fill-opacity="${String(fill.opacity)}">${spans}</text>`;
}

/** Axis-aligned bounds over every visible element, including arrow points. */
function bounds(elements: readonly ExcalidrawElement[]): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const grow = (x: number, y: number): void => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };
  for (const el of elements) {
    if (el.type === "arrow") {
      for (const p of el.points ?? []) grow(el.x + (p[0] ?? 0), el.y + (p[1] ?? 0));
      continue;
    }
    grow(el.x, el.y);
    grow(el.x + el.width, el.y + el.height);
  }
  if (!Number.isFinite(minX)) return { x: 0, y: 0, width: 1, height: 1 };
  const pad = 16;
  return {
    x: round(minX - pad),
    y: round(minY - pad),
    width: round(maxX - minX + pad * 2),
    height: round(maxY - minY + pad * 2),
  };
}

export interface RenderedDiagram {
  readonly svg: string;
  readonly width: number;
  readonly height: number;
  readonly elements: number;
}

export function renderExcalidrawSvg(
  file: string,
  scene: ExcalidrawScene,
  title: string,
): RenderedDiagram {
  const visible = scene.elements.filter((e) => e.isDeleted !== true);
  for (const el of visible) {
    if (!SUPPORTED.has(el.type)) throw new UnsupportedElementError(file, el.type);
  }

  const box = bounds(visible);

  // Rectangles first, then arrows, then text: Excalidraw's own z-order is authoring
  // order, which puts labels behind boxes in a couple of these scenes.
  const order: Record<string, number> = { rectangle: 0, arrow: 1, text: 2 };
  const sorted = [...visible].sort((a, b) => (order[a.type] ?? 0) - (order[b.type] ?? 0));

  const body = sorted
    .map((el) => {
      const alpha = (el.opacity ?? 100) / 100;
      const inner =
        el.type === "rectangle"
          ? renderRectangle(el)
          : el.type === "arrow"
            ? renderArrow(el)
            : renderText(el);
      if (inner === "") return "";
      return alpha < 1 ? `<g opacity="${String(round(alpha))}">${inner}</g>` : inner;
    })
    .filter(Boolean)
    .join("\n  ");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${String(box.x)} ${String(box.y)} ${String(box.width)} ${String(box.height)}" width="${String(box.width)}" height="${String(box.height)}" role="img" aria-labelledby="dgm-title" font-family="var(--font-sans, ui-sans-serif, system-ui, sans-serif)">
  <title id="dgm-title">${escapeXml(title)}</title>
  ${body}
</svg>
`;

  return { svg, width: box.width, height: box.height, elements: visible.length };
}
