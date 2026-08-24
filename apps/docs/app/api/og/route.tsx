import { brand, buildThemes, hslToHex } from "@osctf/tokens";
import { ImageResponse } from "next/og";

import { findPage } from "@/lib/corpus";
import { satoshiForOg } from "@/lib/og-fonts";
import { project } from "@/lib/site";

/**
 * Per-page Open Graph cards.
 *
 * A route rather than a co-located `opengraph-image` file, because those cannot live under
 * an optional catch-all — `/docs/[[...slug]]/opengraph-image` puts the catch-all in the
 * middle of the path, and Next refuses it at request time with "Catch-all must be the last
 * part of the URL", which 500s every route on the site.
 *
 * It takes a PATH, never text. The title and description are looked up from the corpus, so
 * this endpoint cannot be made to render arbitrary words on this domain — an open
 * text-to-image endpoint is a defacement primitive with somebody else's certificate on it.
 */
export const runtime = "nodejs";

const theme = buildThemes(brand).light;
const INK = hslToHex(theme.tokens.foreground);
const MUTED = hslToHex(theme.tokens["muted-foreground"]);
const LINE = hslToHex(theme.tokens.border);
const ACCENT = hslToHex(theme.tokens.primary);
const PAPER = hslToHex(theme.tokens.background);

export function GET(request: Request): Response {
  const path = new URL(request.url).searchParams.get("path") ?? "/";
  const page = findPage(path);

  const title = page?.title ?? project.name;
  const description = page?.description ?? project.tagline;
  // A long title gets a smaller face rather than a clipped one; a card that cuts a word in
  // half is worse than a card set slightly smaller.
  const titleSize = title.length > 34 ? 54 : title.length > 22 ? 64 : 74;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: PAPER,
          padding: "72px 80px",
          fontFamily: "Satoshi",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 32, height: 32, background: ACCENT, borderRadius: 5 }} />
          <div style={{ display: "flex", fontSize: 28, fontWeight: 700, color: INK }}>
            {`${project.name} documentation`}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div
            style={{
              display: "flex",
              fontSize: titleSize,
              fontWeight: 700,
              color: INK,
              lineHeight: 1.08,
              letterSpacing: -1.4,
            }}
          >
            {title}
          </div>
          <div
            style={{ display: "flex", fontSize: 28, color: MUTED, lineHeight: 1.35, maxHeight: 78, overflow: "hidden" }}
          >
            {description}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            borderTop: `1px solid ${LINE}`,
            paddingTop: 22,
            fontSize: 22,
            color: MUTED,
          }}
        >
          <div style={{ display: "flex" }}>{page?.path ?? "/"}</div>
          <div style={{ display: "flex", color: ACCENT }}>{`Open source · ${project.licence}`}</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: satoshiForOg(),
      headers: {
        // Deterministic for a given path and build, so it can be cached hard.
        "cache-control": "public, max-age=0, s-maxage=31536000, immutable",
      },
    },
  );
}
