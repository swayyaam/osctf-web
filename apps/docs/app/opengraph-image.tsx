import { brand, hslToHex, buildThemes } from "@osctf/tokens";
import { ImageResponse } from "next/og";

import { satoshiForOg } from "@/lib/og-fonts";
import { project } from "@/lib/site";

/**
 * The site-wide Open Graph image.
 *
 * Blue on white, one hairline, the wordmark and the tagline. No gradient and no
 * illustration — the same rules the pages follow, because a share card that looks like a
 * different product is a share card that misrepresents one.
 *
 * The colours come from the token package, which sampled them from the logo. Typing a hex
 * here would be the one place on the site where the brand could drift.
 */
export const alt = `${project.name} — ${project.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const theme = buildThemes(brand).light;
const INK = hslToHex(theme.tokens.foreground);
const MUTED = hslToHex(theme.tokens["muted-foreground"]);
const LINE = hslToHex(theme.tokens.border);
const ACCENT = hslToHex(theme.tokens.primary);
const PAPER = hslToHex(theme.tokens.background);

export default function Image(): ImageResponse {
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
          <div style={{ width: 40, height: 40, background: ACCENT, borderRadius: 6 }} />
          <div style={{ fontSize: 34, fontWeight: 700, color: INK, letterSpacing: -0.5 }}>
            {project.name}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 62, fontWeight: 700, color: INK, lineHeight: 1.1, letterSpacing: -1.5 }}>
            Per-team isolated challenge instances.
          </div>
          <div style={{ fontSize: 30, color: MUTED, lineHeight: 1.35 }}>{project.tagline}</div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: `1px solid ${LINE}`,
            paddingTop: 24,
            fontSize: 24,
            color: MUTED,
          }}
        >
          <div style={{ display: "flex" }}>{project.repo.replace("https://", "")}</div>
          <div style={{ display: "flex", color: ACCENT }}>{project.licence}</div>
        </div>
      </div>
    ),
    { ...size, fonts: satoshiForOg() },
  );
}
