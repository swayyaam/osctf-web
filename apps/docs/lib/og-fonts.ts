import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Satoshi, in the form the Open Graph renderer can actually read.
 *
 * Satori — what `next/og` draws with — cannot parse `woff2` and does not interpolate a
 * variable font's axis, so the cards need static TTF instances rather than the single
 * variable file every page uses. These are read at build time and never reach a browser.
 *
 * Loaded lazily and memoised: two 73 KB buffers should be read once per instance, not once
 * per card.
 */
let cached: { name: string; data: Buffer; weight: 400 | 700; style: "normal" }[] | null = null;

export function satoshiForOg(): { name: string; data: Buffer; weight: 400 | 700; style: "normal" }[] {
  cached ??= [
    {
      name: "Satoshi",
      data: readFileSync(join(process.cwd(), "assets", "fonts", "satoshi-regular.ttf")),
      weight: 400,
      style: "normal",
    },
    {
      name: "Satoshi",
      data: readFileSync(join(process.cwd(), "assets", "fonts", "satoshi-bold.ttf")),
      weight: 700,
      style: "normal",
    },
  ];
  return cached;
}
