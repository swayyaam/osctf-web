import localFont from "next/font/local";

/**
 * Self-hosted, latin-subset, variable. No external font request is made on any page —
 * a render-blocking connection to a font CDN is the easiest way to lose the
 * performance budget, and it leaks a visitor's IP to a third party for no benefit.
 *
 * `display: swap` plus a metric-adjusted fallback keeps CLS at zero: text paints
 * immediately in the fallback and reflows by nothing when the face arrives.
 */
export const sans = localFont({
  src: "../assets/fonts/inter-latin-variable.woff2",
  variable: "--font-inter",
  display: "swap",
  weight: "100 900",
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
