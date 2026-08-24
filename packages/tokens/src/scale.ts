import { type Hsl, clamp, round } from "./color";

/**
 * The accent scale is DERIVED from the logo, never typed in. If the logo's blue ever
 * changes, `pnpm tokens` re-samples it and the whole ladder moves with it — there is
 * no second place holding a stale hex.
 *
 * Step 600 is the sampled colour itself. Lighter steps walk lightness toward
 * `L_LIGHTEST` while shedding saturation (a fully-saturated near-white blue reads as a
 * printing error); darker steps walk toward `L_DARKEST` with a gentler taper.
 */
export const BRAND_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const;
export type BrandStep = (typeof BRAND_STEPS)[number];

/** The step that IS the sampled logo colour. */
export const BRAND_BASE_STEP: BrandStep = 600;

const L_LIGHTEST = 97;
const L_DARKEST = 24;
/** Saturation retained at the palest step, as a fraction of the sampled saturation. */
const S_LIGHT_FLOOR = 0.9;
/** Saturation retained at the darkest step. */
const S_DARK_FLOOR = 0.86;

/** Position of each step on a 0..1 ramp, 0 = lightest, 1 = darkest. */
const RAMP: Record<BrandStep, number> = {
  50: 0,
  100: 0.11,
  200: 0.26,
  300: 0.44,
  400: 0.66,
  500: 0.85,
  600: 1,
  700: 1.16,
  800: 1.38,
  900: 1.62,
};

export function buildBrandScale(base: Hsl): Record<BrandStep, Hsl> {
  const out = {} as Record<BrandStep, Hsl>;
  for (const step of BRAND_STEPS) {
    const t = RAMP[step];
    if (t <= 1) {
      // Lighter half: interpolate from the palest lightness down to the sampled one.
      const l = L_LIGHTEST + (base.l - L_LIGHTEST) * t;
      const s = base.s * (S_LIGHT_FLOOR + (1 - S_LIGHT_FLOOR) * t);
      out[step] = { h: base.h, s: round(clamp(s, 0, 100)), l: round(clamp(l, 0, 100)) };
    } else {
      // Darker half: `t` runs past 1; normalise it back to a 0..1 walk toward L_DARKEST.
      const k = (t - 1) / (RAMP[900] - 1);
      const l = base.l + (L_DARKEST - base.l) * k;
      const s = base.s * (1 + (S_DARK_FLOOR - 1) * k);
      out[step] = { h: base.h, s: round(clamp(s, 0, 100)), l: round(clamp(l, 0, 100)) };
    }
  }
  return out;
}
