import { type Hsl, contrastRatio } from "./color";
import { BRAND_STEPS, type BrandStep, buildBrandScale } from "./scale";
import { radiusRem, shadowOverlay } from "./scalar";

/**
 * THE GREYS. Three, and only three, carry structure:
 *
 *   --border     hairlines between regions
 *   --fg-muted   secondary text
 *   --fg         primary text
 *
 * `--background` and the two surface tints below are not a fourth, fifth and sixth
 * grey — they are the page itself and two barely-there washes of it used for a hovered
 * row and a selected row. If a design problem seems to need another grey, it almost
 * certainly needs a hairline instead.
 */
interface Neutrals {
  readonly background: Hsl;
  readonly fg: Hsl;
  readonly fgMuted: Hsl;
  readonly border: Hsl;
  /** Wash used for a table's hover row and inline code. */
  readonly surface: Hsl;
  /** Wash used for a selected row. */
  readonly surfaceAccent: Hsl;
}

const grey = (l: number): Hsl => ({ h: 0, s: 0, l });

const LIGHT_NEUTRALS: Neutrals = {
  background: grey(100),
  fg: grey(4),
  fgMuted: grey(35),
  border: grey(90),
  surface: grey(97),
  surfaceAccent: grey(96),
};

const DARK_NEUTRALS: Neutrals = {
  background: grey(7),
  fg: grey(93),
  fgMuted: grey(63),
  border: grey(18),
  surface: grey(11),
  surfaceAccent: grey(14),
};

/**
 * The accent step used for links and focus rings differs between themes because the
 * SAME blue cannot clear 4.5:1 on both white and near-black. Rather than pick one by
 * eye, walk the generated scale and take the first step that actually passes — and
 * throw if none does, so a future logo change fails the token build instead of
 * shipping unreadable links.
 */
function pickAccessibleStep(
  scale: Record<BrandStep, Hsl>,
  background: Hsl,
  order: readonly BrandStep[],
): { step: BrandStep; color: Hsl } {
  for (const step of order) {
    const color = scale[step];
    if (contrastRatio(color, background) >= 4.5) return { step, color };
  }
  const best = order
    .map((s) => `${s}:${contrastRatio(scale[s], background).toFixed(2)}`)
    .join(" ");
  throw new Error(
    `tokens: no brand step reaches 4.5:1 on background ${JSON.stringify(background)} (${best}). ` +
      `The sampled logo colour cannot carry links on this theme; widen the scale in scale.ts.`,
  );
}

/**
 * Every colour custom property the site declares, named exactly. A `Record<string, Hsl>`
 * would hand every consumer an `Hsl | undefined` for a token that always exists, which
 * turns a real guarantee into a non-null assertion at each call site.
 */
export const THEME_TOKEN_NAMES = [
  "background",
  "foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "border",
  "input",
  "ring",
  "popover",
  "popover-foreground",
  "destructive",
  "destructive-foreground",
  "shadow-color",
] as const;

export type ThemeTokenName = (typeof THEME_TOKEN_NAMES)[number];
export type ThemeTokens = Readonly<Record<ThemeTokenName, Hsl>>;

export interface Theme {
  readonly name: "light" | "dark";
  readonly neutrals: Neutrals;
  readonly accent: Hsl;
  readonly accentStep: BrandStep;
  readonly tokens: ThemeTokens;
}

function buildTheme(name: "light" | "dark", base: Hsl, neutrals: Neutrals): Theme {
  const scale = buildBrandScale(base);
  // Light theme: prefer the sampled colour, darkening if it cannot carry text.
  // Dark theme: start at the sampled colour and lighten.
  const order =
    name === "light"
      ? ([600, 700, 800, 900] as const)
      : ([600, 500, 400, 300, 200] as const);
  const { step, color } = pickAccessibleStep(scale, neutrals.background, order);
  const onAccent = contrastRatio(neutrals.background, color) >= 4.5 ? neutrals.background : grey(100);

  return {
    name,
    neutrals,
    accent: color,
    accentStep: step,
    tokens: {
      // ---- the shadcn contract; components read these and nothing else -------------
      background: neutrals.background,
      foreground: neutrals.fg,
      primary: color,
      "primary-foreground": onAccent,
      secondary: neutrals.surface,
      "secondary-foreground": neutrals.fg,
      muted: neutrals.surface,
      "muted-foreground": neutrals.fgMuted,
      accent: neutrals.surfaceAccent,
      "accent-foreground": neutrals.fg,
      border: neutrals.border,
      input: neutrals.border,
      ring: color,
      popover: neutrals.background,
      "popover-foreground": neutrals.fg,
      // Defined because shadcn expects them; deliberately UNUSED. A documentation site
      // has no error state, and a red that never appears cannot drift.
      destructive: name === "light" ? { h: 0, s: 65, l: 42 } : { h: 0, s: 62, l: 62 },
      "destructive-foreground": name === "light" ? grey(100) : grey(7),
      // ---- the site's own names, for surfaces shadcn has no opinion about -----------
      "shadow-color": grey(name === "light" ? 4 : 0),
    },
  };
}

export function buildThemes(base: Hsl): { light: Theme; dark: Theme } {
  return {
    light: buildTheme("light", base, LIGHT_NEUTRALS),
    dark: buildTheme("dark", base, DARK_NEUTRALS),
  };
}

export const scalarTokens = {
  radius: `${radiusRem}rem`,
  "overlay-shadow": shadowOverlay,
} as const;

export { BRAND_STEPS, LIGHT_NEUTRALS, DARK_NEUTRALS };
