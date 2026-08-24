import type { MDXComponents } from "mdx/types";
import Link from "next/link";

import { Callout } from "./callout";
import { Diagram } from "./diagram";
import { Fact } from "./fact";

/**
 * What MDX is allowed to render.
 *
 * A closed set on purpose: every page is built from the same handful of components, so
 * two pages cannot look different because their authors reached for different things.
 * Adding one is a decision, not a reflex.
 */
export const mdxComponents: MDXComponents = {
  a: ({ href, children, ...props }) => {
    const target = typeof href === "string" ? href : "";
    if (target.startsWith("/")) {
      return (
        <Link href={target} {...props}>
          {children}
        </Link>
      );
    }
    return (
      <a href={target} rel="noreferrer noopener" target="_blank" {...props}>
        {children}
      </a>
    );
  },
  // Reference tables break the reading measure, so they get their own scroll container
  // rather than forcing the page body to scroll sideways.
  table: ({ children, ...props }) => (
    <div className="table-wrap">
      <table {...props}>{children}</table>
    </div>
  ),
  Callout,
  Diagram,
  Fact,
};
