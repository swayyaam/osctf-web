import { type Hsl, parseHex, rgbToHsl } from "./color";
import generated from "./generated/brand.json" with { type: "json" };

/**
 * The sampled logo colour, and where it came from. `scripts/generate.ts` writes the
 * JSON; this module is the typed read side, so the rest of the workspace never touches
 * a file path or a hex string.
 */
export interface BrandSource {
  /** Repo-relative path of the asset that was sampled. */
  readonly file: string;
  /** The literal fill value found in that file. */
  readonly hex: string;
  /** How many distinct non-white fills the asset contained (1 is the healthy case). */
  readonly candidates: readonly string[];
}

export const brandSource: BrandSource = generated;
export const brand: Hsl = rgbToHsl(parseHex(generated.hex));
