/**
 * @osctf/tokens — the single source of colour, type, space and motion for every app
 * in this workspace, present and future.
 *
 * Nothing else in the repository declares a colour. `packages/ui` reads these as CSS
 * custom properties; `apps/docs` imports the generated stylesheet and never adds to it.
 */
export {
  type Hsl,
  type Rgb,
  contrastRatio,
  hslToHex,
  hslToRgb,
  hslToTriplet,
  meetsAA,
  parseHex,
  relativeLuminance,
  rgbToHex,
  rgbToHsl,
} from "./color";

export { BRAND_STEPS, BRAND_BASE_STEP, type BrandStep, buildBrandScale } from "./scale";
export {
  type Theme,
  type ThemeTokenName,
  type ThemeTokens,
  THEME_TOKEN_NAMES,
  buildThemes,
  scalarTokens,
} from "./theme";
export { renderTokensCss } from "./css";
export { SPACE_UNIT_PX, motion, radiusRem, shadowOverlay, typography, zIndex } from "./scalar";
export { brand, brandSource } from "./brand";
export { themeColorHex } from "./meta";
