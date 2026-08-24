import { hslToHex } from "./color";
import { buildThemes } from "./theme";
import { brand } from "./brand";

/**
 * The two hex values the browser chrome needs.
 *
 * `<meta name="theme-color">` cannot take a custom property — the value must be a
 * literal — so it is computed here from the same theme every other surface reads,
 * rather than typed into a layout file where it would silently diverge from the page
 * behind it.
 */
const themes = buildThemes(brand);

export const themeColorHex = {
  light: hslToHex(themes.light.tokens.background),
  dark: hslToHex(themes.dark.tokens.background),
} as const;
