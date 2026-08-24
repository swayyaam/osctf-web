/**
 * The one place that knows what this site's origin is.
 *
 * EVERY absolute URL the site emits routes through here: canonical tags, sitemap,
 * robots, Open Graph image URLs, JSON-LD `@id`, the links inside `/llms.txt` and
 * `/llms-full.txt`, the MCP configuration snippet, and the copy-button payloads.
 *
 * Cutting over to a custom domain is therefore: add the domain in Vercel, set
 * NEXT_PUBLIC_SITE_URL, redeploy. No code change. There is no hostname literal
 * anywhere else in the repository, and `scripts/check-design-invariants.mjs` fails the
 * build if one appears.
 */
export const siteUrl: string =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000");

/** Absolute URL for a site-relative path. */
export function absolute(path: string): string {
  return new URL(path, siteUrl).toString();
}

/** Facts about the documented project. Not configuration — these are what OSCTF is. */
export const project = {
  name: "OSCTF",
  tagline: "Open-source, self-hostable platform for cybersecurity competitions and training.",
  repo: "https://github.com/swayyaam/OSCTF",
  goModule: "github.com/swayyaam/OSCTF",
  image: "ghcr.io/swayyaam/osctf:latest",
  licence: "Apache-2.0",
} as const;

/** Deep link to a file in the platform repository at the commit the content was synced from. */
export function sourceFileUrl(path: string, sha: string, line?: number): string {
  return `${project.repo}/blob/${sha}/${path}${line === undefined ? "" : `#L${String(line)}`}`;
}
