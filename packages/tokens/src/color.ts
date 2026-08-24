/**
 * Colour maths. Small, exact, and dependency-free on purpose: this file decides what
 * every surface in every future app is allowed to look like, and it is easier to
 * verify twenty lines of sRGB conversion than to audit a colour library.
 *
 * Everything is expressed as an HSL triple because that is the contract shadcn
 * components read (`hsl(var(--primary))`), so the tokens can stay in the form the
 * components consume without a conversion step at render time.
 */

export interface Hsl {
  /** Hue in degrees, 0–360. */
  readonly h: number;
  /** Saturation percentage, 0–100. */
  readonly s: number;
  /** Lightness percentage, 0–100. */
  readonly l: number;
}

export interface Rgb {
  /** 0–255 */
  readonly r: number;
  /** 0–255 */
  readonly g: number;
  /** 0–255 */
  readonly b: number;
}

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));
const round = (n: number, dp = 2): number => {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
};

/** Parse `#rgb`, `#rrggbb`, or `#rrggbbaa` (alpha ignored — tokens are opaque). */
export function parseHex(hex: string): Rgb {
  const raw = hex.trim().replace(/^#/, "");
  const expand =
    raw.length === 3 || raw.length === 4 ? raw.replace(/[0-9a-fA-F]/g, (c) => c + c) : raw;
  if (!/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(expand)) {
    throw new Error(`not a hex colour: ${hex}`);
  }
  return {
    r: Number.parseInt(expand.slice(0, 2), 16),
    g: Number.parseInt(expand.slice(2, 4), 16),
    b: Number.parseInt(expand.slice(4, 6), 16),
  };
}

export function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;

  if (d === 0) return { h: 0, s: 0, l: round(l * 100) };

  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === rn) h = ((gn - bn) / d) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  h *= 60;
  if (h < 0) h += 360;

  return { h: round(h), s: round(s * 100), l: round(l * 100) };
}

export function hslToRgb({ h, s, l }: Hsl): Rgb {
  const sn = s / 100;
  const ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const [r1, g1, b1] =
    hp < 1
      ? [c, x, 0]
      : hp < 2
        ? [x, c, 0]
        : hp < 3
          ? [0, c, x]
          : hp < 4
            ? [0, x, c]
            : hp < 5
              ? [x, 0, c]
              : [c, 0, x];
  const m = ln - c / 2;
  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const h = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`;
}

export const hslToHex = (hsl: Hsl): string => rgbToHex(hslToRgb(hsl));

/**
 * The CSS custom-property form shadcn expects: three space-separated components with
 * no `hsl()` wrapper, so a component can write `hsl(var(--primary) / 0.5)`.
 */
export const hslToTriplet = ({ h, s, l }: Hsl): string => `${h} ${s}% ${l}%`;

/** WCAG 2.1 relative luminance. */
export function relativeLuminance(rgb: Rgb): number {
  const ch = (v: number): number => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(rgb.r) + 0.7152 * ch(rgb.g) + 0.0722 * ch(rgb.b);
}

/** WCAG 2.1 contrast ratio, 1–21. */
export function contrastRatio(a: Hsl, b: Hsl): number {
  const la = relativeLuminance(hslToRgb(a));
  const lb = relativeLuminance(hslToRgb(b));
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return round((hi + 0.05) / (lo + 0.05), 2);
}

export const meetsAA = (fg: Hsl, bg: Hsl, large = false): boolean =>
  contrastRatio(fg, bg) >= (large ? 3 : 4.5);

export { clamp, round };
