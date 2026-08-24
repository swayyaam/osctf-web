import { type Hsl, hslToTriplet } from "./color";
import { buildBrandScale, BRAND_STEPS } from "./scale";
import { type Theme, buildThemes, scalarTokens } from "./theme";
import { motion, typography } from "./scalar";

const decl = (name: string, value: string): string => `  --${name}: ${value};`;

const indent = (block: string): string =>
  block
    .split("\n")
    .map((l) => (l.trim() ? `  ${l}` : l))
    .join("\n");

function themeBlock(selector: string, theme: Theme, extra: string[] = []): string {
  const lines = Object.entries(theme.tokens).map(([k, v]) => decl(k, hslToTriplet(v)));
  return [`${selector} {`, ...lines, ...extra, "}"].join("\n");
}

/**
 * Renders the entire stylesheet of custom properties. This is the ONLY place in the
 * repository where a colour value is written, and `packages/eslint-config` enforces
 * that with `osctf/no-color-literals`.
 *
 * The file it produces is committed, so a palette change lands as a reviewable diff
 * rather than as a build-time surprise.
 */
export function renderTokensCss(base: Hsl, provenance: string): string {
  const { light, dark } = buildThemes(base);
  const scale = buildBrandScale(base);

  const brandDecls = BRAND_STEPS.map((s) => decl(`brand-${s}`, hslToTriplet(scale[s])));

  const staticDecls = [
    decl("brand", hslToTriplet(base)),
    ...brandDecls,
    "",
    decl("radius", scalarTokens.radius),
    decl("overlay-shadow", scalarTokens["overlay-shadow"]),
    "",
    decl("font-sans", typography.families.sans),
    decl("font-mono", typography.families.mono),
    decl("measure", `${typography.measureCh}ch`),
    "",
    decl("duration", `${motion.durationMs}ms`),
    decl("easing", motion.easing),
  ];

  return `/*
 * GENERATED — do not edit. Run \`pnpm tokens\` to regenerate.
 *
 * ${provenance}
 *
 * The accent is sampled from the logo, never typed in. The greys are the three that
 * carry structure (--border, --muted-foreground, --foreground) plus the page itself
 * and two washes of it. There is exactly one shadow, and it is for floating layers
 * only. There are no gradients here because there are none anywhere.
 *
 * Light accent: --brand-${light.accentStep}. Dark accent: --brand-${dark.accentStep}.
 * Both were chosen by walking the scale for the first step clearing WCAG AA (4.5:1)
 * against that theme's background — see theme.ts:pickAccessibleStep.
 */

:root {
${staticDecls.join("\n")}
}

${themeBlock(":root", light)}

${themeBlock(".dark", dark)}

@media (prefers-color-scheme: dark) {
${indent(themeBlock(":root:not(.light)", dark))}
}

/* Motion is an acknowledgement of input, never a performance. */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    scroll-behavior: auto !important;
  }
}
`;
}
