import Link from "next/link";

import { project } from "@/lib/site";
import { PaletteHint } from "./palette/palette-hint";
import { SiteMenu } from "./site-menu";
import { ThemeToggle } from "./theme-toggle";

/**
 * The header holds at most four things: the wordmark, the palette affordance, a link to
 * the repository, and the theme control. There is no navigation bar, no menu and no call
 * to action — everything else a header would normally carry lives in the palette, one
 * keystroke away, which is what lets the visible interface stay this empty.
 *
 * A phone has neither the sidebar nor a keystroke, so there, and only there, the palette
 * affordance gives way to a menu that holds both.
 */
export function SiteHeader(): React.JSX.Element {
  return (
    <>
      <Link
        href="/"
        className="font-mono text-sm font-semibold tracking-tight text-foreground transition-colors hover:text-primary"
      >
        {project.name}
      </Link>

      <PaletteHint />

      <div className="ml-auto flex items-center gap-1">
        <a
          href={project.repo}
          rel="noreferrer noopener"
          target="_blank"
          className="rounded-md px-2 py-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          GitHub
        </a>
        <ThemeToggle />
        <SiteMenu />
      </div>
    </>
  );
}
