import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import bundleAnalyzer from "@next/bundle-analyzer";
import { createMDX } from "fumadocs-mdx/next";

const withMDX = createMDX();
const withAnalyzer = bundleAnalyzer({ enabled: process.env.ANALYZE === "true" });

/** @type {import('next').NextConfig} */
const config = {
  // Pin the trace root to the workspace. Without it Next walks up until it finds a
  // lockfile and can land outside the repository entirely.
  outputFileTracingRoot: join(dirname(fileURLToPath(import.meta.url)), "..", ".."),
  reactStrictMode: true,
  poweredByHeader: false,
  // Every content page is statically generated. There is no client-side data fetching
  // for content anywhere on this site; the only dynamic routes are the agent endpoints.
  output: undefined,
  typedRoutes: true,
  // Workspace packages ship TypeScript source rather than a build artifact, so there is
  // no build step between editing a package and seeing it in the app.
  transpilePackages: [
    "@osctf/agent",
    "@osctf/content",
    "@osctf/registry",
    "@osctf/seo",
    "@osctf/tokens",
    "@osctf/ui",
  ],
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: false },
  /*
   * No `optimizePackageImports` for an icon library: the design permits six icons and
   * needed none. Every control on this site is text or a hairline, so `lucide-react` is
   * not a dependency at all.
   */

  /**
   * `/docs/install.md` serves the markdown twin of `/docs/install`.
   *
   * A rewrite rather than a route named `.md`: the suffix is a representation of the same
   * resource, not a different one, and the twin route can then be prerendered like every
   * other piece of content. `Accept: text/markdown` on the HTML route reaches the same
   * place through the middleware.
   */
  async rewrites() {
    return [
      // A regex param, not `:path*`: path-to-regexp refuses a catch-all followed by a
      // literal, and `/:path*.md` fails at request time rather than at build time — every
      // request 500s with "Catch-all must be the last part of the URL."
      { source: "/:path(.*)\\.md", destination: "/api/markdown/:path" },
    ];
  },
};

export default withAnalyzer(withMDX(config));
