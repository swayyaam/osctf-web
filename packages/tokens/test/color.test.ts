import { describe, expect, it } from "vitest";

import { contrastRatio, hslToHex, parseHex, rgbToHsl } from "../src/color";

describe("colour maths", () => {
  it("round-trips hex through HSL", () => {
    for (const hex of ["#004dff", "#ffffff", "#000000", "#7f3fbf", "#12ab34"]) {
      expect(hslToHex(rgbToHsl(parseHex(hex)))).toBe(hex);
    }
  });

  it("expands shorthand hex", () => {
    expect(parseHex("#08f")).toEqual({ r: 0, g: 136, b: 255 });
  });

  it("rejects a value that is not a colour", () => {
    expect(() => parseHex("blue")).toThrow(/not a hex colour/);
  });

  it("computes the WCAG reference contrast ratios", () => {
    const white = { h: 0, s: 0, l: 100 };
    const black = { h: 0, s: 0, l: 0 };
    expect(contrastRatio(white, black)).toBe(21);
    expect(contrastRatio(white, white)).toBe(1);
  });
});
