import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

/**
 * The filesystem half of the corpus.
 *
 * Node-only, and therefore reachable only through `@osctf/agent/node`. Everything that is
 * pure text handling lives in `markdown.ts`, which the browser bundle can import.
 */

/** Every `.mdx` under a directory, as repo-relative paths mapped to their slugs. */
export function readMdxDirectory(root: string): { slug: string; markdown: string }[] {
  const out: { slug: string; markdown: string }[] = [];
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) {
        walk(full);
        continue;
      }
      if (!name.endsWith(".mdx")) continue;
      const slug = relative(root, full)
        .split(sep)
        .join("/")
        .replace(/\.mdx$/, "")
        .replace(/\/index$/, "");
      out.push({ slug, markdown: readFileSync(full, "utf8") });
    }
  };
  walk(root);
  return out.sort((a, b) => a.slug.localeCompare(b.slug));
}
