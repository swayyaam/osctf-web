import { describe, expect, it } from "vitest";

import { brand, brandSource } from "../src/brand";
import { contrastRatio } from "../src/color";
import { BRAND_STEPS, buildBrandScale } from "../src/scale";
import { buildThemes } from "../src/theme";
import { renderTokensCss } from "../src/css";

const themes = buildThemes(brand);

describe("brand sampling", () => {
  it("came from the logo, not from a literal in a source file", () => {
    expect(brandSource.file).toBe("public/logo.svg");
    expect(brandSource.candidates).toHaveLength(1);
  });
});

describe("the generated scale", () => {
  it("holds the logo's hue across every step", () => {
    const scale = buildBrandScale(brand);
    for (const step of BRAND_STEPS) expect(scale[step].h).toBeCloseTo(brand.h, 5);
  });

  it("descends in lightness strictly, so no two steps are interchangeable", () => {
    const ls = BRAND_STEPS.map((s) => buildBrandScale(brand)[s].l);
    expect(ls).toEqual([...ls].sort((a, b) => b - a));
    expect(new Set(ls).size).toBe(ls.length);
  });
});

describe("accessibility is enforced, not assumed", () => {
  for (const theme of [themes.light, themes.dark]) {
    describe(theme.name, () => {
      const bg = theme.tokens.background;

      it("body text clears WCAG AA", () => {
        expect(contrastRatio(theme.tokens.foreground, bg)).toBeGreaterThanOrEqual(4.5);
      });

      it("muted text clears WCAG AA", () => {
        expect(contrastRatio(theme.tokens["muted-foreground"], bg)).toBeGreaterThanOrEqual(4.5);
      });

      it("links and focus rings clear WCAG AA", () => {
        expect(contrastRatio(theme.tokens.primary, bg)).toBeGreaterThanOrEqual(4.5);
      });

      it("text on the accent clears WCAG AA", () => {
        expect(
          contrastRatio(theme.tokens["primary-foreground"], theme.tokens.primary),
        ).toBeGreaterThanOrEqual(4.5);
      });
    });
  }
});

describe("the rendered stylesheet obeys the design constraints", () => {
  const css = renderTokensCss(brand, "test");

  it("contains no gradient, blur or glow", () => {
    expect(css).not.toMatch(/linear-gradient|radial-gradient|backdrop-filter/);
  });

  it("declares exactly one shadow, plus the colour it is drawn in", () => {
    const names = new Set([...css.matchAll(/--(shadow-[a-z-]+):/g)].map((m) => m[1]));
    expect([...names].sort()).toEqual(["shadow-color"]);
    // Exactly one property carries an actual shadow value; --shadow-color is its input.
    const carriers = [...css.matchAll(/--([a-z-]+):[^;]*\d+px[^;]*hsl\(var\(--shadow-color/g)];
    expect(carriers.map((m) => m[1])).toEqual(["overlay-shadow"]);
  });

  it("caps the radius at 4px", () => {
    const m = /--radius:\s*([\d.]+)rem/.exec(css);
    expect(m).not.toBeNull();
    expect(Number(m?.[1]) * 16).toBeLessThanOrEqual(4);
  });

  it("defines a dark theme by both class and media query, so there is no flash", () => {
    expect(css).toMatch(/\.dark\s*\{/);
    expect(css).toMatch(/@media \(prefers-color-scheme: dark\)/);
  });
});
