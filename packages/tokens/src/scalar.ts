/**
 * Non-colour tokens: type, space, radius, motion.
 *
 * These are as much a part of "one visual system" as the palette. A page that invents
 * its own line-height is as inconsistent as one that invents its own blue, and this is
 * the single place either can be changed.
 */

/** 8px grid. Every vertical rhythm and gutter is a multiple of this. */
export const SPACE_UNIT_PX = 8;

export const typography = {
  /** Reading measure. Prose is capped here; reference tables deliberately are not. */
  measureCh: 72,
  fontSizePx: { xs: 12, sm: 13, base: 16, lg: 18, xl: 21, "2xl": 26, "3xl": 33 },
  lineHeight: { tight: 1.2, snug: 1.35, base: 1.65, relaxed: 1.75 },
  /** Identifiers — env vars, paths, endpoints, flags — are always monospace. */
  families: {
    sans: '"Satoshi", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
    mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, "SF Mono", Menlo, monospace',
  },
} as const;

/** 0–4px, never more. 4px is the maximum the design permits. */
export const radiusRem = 0.25;

export const motion = {
  /** Transitions exist to acknowledge input, not to perform. 120ms is the ceiling. */
  durationMs: 120,
  easing: "cubic-bezier(0.2, 0, 0.38, 1)",
  /** The only properties allowed to transition anywhere on the site. */
  properties: ["background-color", "border-color", "color", "opacity"] as const,
} as const;

/**
 * The single shadow token. It exists for floating layers — the command palette,
 * popovers, dropdowns, the mobile sheet — where depth separation is load-bearing
 * because the layer genuinely sits above the page. Nothing anchored in the page flow
 * may use it.
 */
export const shadowOverlay =
  "0 1px 2px 0 hsl(var(--shadow-color) / 0.06), 0 8px 24px -6px hsl(var(--shadow-color) / 0.14)";

export const zIndex = {
  base: 0,
  sticky: 10,
  header: 20,
  overlay: 50,
  palette: 60,
} as const;
