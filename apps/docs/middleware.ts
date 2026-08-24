import { type NextRequest, NextResponse } from "next/server";

/**
 * Content negotiation for agents.
 *
 * `curl -H "Accept: text/markdown" <site>/docs/install` returns the same content as
 * `/docs/install.md`. An agent that asks for markdown should not have to know this site's
 * URL convention to get it, and a `.md` suffix is a convention rather than a standard.
 *
 * Deliberately narrow: it only fires when markdown is preferred over HTML, so a browser —
 * which sends `text/html` first — is never affected. Everything else passes straight
 * through, which is what keeps a middleware on every request from being a cost.
 */
export function middleware(request: NextRequest): NextResponse {
  const accept = request.headers.get("accept") ?? "";
  const wantsMarkdown = accept.includes("text/markdown") && !accept.includes("text/html");
  if (!wantsMarkdown) return NextResponse.next();

  const { pathname } = request.nextUrl;
  const url = request.nextUrl.clone();
  url.pathname = `/api/markdown${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  /*
   * Content paths only. The agent endpoints already speak for themselves, and the static
   * asset paths have no markdown representation to negotiate.
   */
  matcher: ["/", "/docs/:path*", "/api", "/changelog", "/roadmap", "/for-agents"],
};
