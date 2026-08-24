import localFont from "next/font/local";

/**
 * Self-hosted, variable, and served from this origin only.
 *
 * No external font request is made on any page. A render-blocking connection to a font CDN
 * is the easiest way to lose the performance budget, it leaks a visitor's IP to a third
 * party for no benefit, and it would be the one exception the Content-Security-Policy has
 * to carve out for `font-src`.
 *
 * `display: swap` plus a metric-adjusted fallback is what keeps CLS at effectively zero:
 * text paints immediately in the fallback and reflows by almost nothing when the real face
 * arrives.
 */
export const sans = localFont({
  src: "../assets/fonts/satoshi-variable.woff2",
  variable: "--font-satoshi",
  display: "swap",
  // Satoshi's weight axis is 300–900, not 100–900. Declaring the true range matters: the
  // variable font's DEFAULT instance is 900, so a browser that ignores an out-of-range
  // request renders the whole site in Black.
  weight: "300 900",
  fallback: ["system-ui", "-apple-system", "Segoe UI", "sans-serif"],
  adjustFontFallback: "Arial",
});

export const mono = localFont({
  src: "../assets/fonts/jetbrains-mono-latin-variable.woff2",
  variable: "--font-jetbrains-mono",
  display: "swap",
  weight: "100 800",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
});
