import { defineConfig, defineDocs, frontmatterSchema } from "fumadocs-mdx/config";
import rehypePrettyCode from "rehype-pretty-code";
import { z } from "zod";

/**
 * fumadocs is used HEADLESS: the content source, the page tree and the search index,
 * and nothing else. `fumadocs-ui` is deliberately not installed — it is a second design
 * system, and two design systems in one repository means every page is built from
 * whichever one its author reached for first.
 */
const schema = frontmatterSchema.extend({
  /** Which renderer handles this page. Defaults to prose. */
  kind: z.enum(["prose", "reference-table", "api-operation", "changelog"]).default("prose"),
  /** Shipped / In progress / Design only / Roadmap — derived from the platform repo. */
  status: z.enum(["shipped", "in-progress", "design-only", "roadmap"]).optional(),
  /** Repo-relative path in the OSCTF repository these facts come from. */
  sourceFile: z.string().optional(),
});

export const docs = defineDocs({ dir: "content/docs", docs: { schema } });

/**
 * Pages that live at the site root rather than under /docs — the roadmap, the API
 * reference, the changelog, the agent guide.
 *
 * A second collection rather than a second content model: they are the same kind of page,
 * rendered by the same components and indexed by the same search, and only their URL
 * differs. Keeping them as MDX means a top-level page never becomes a hand-built React
 * route that drifts from how every other page looks.
 */
export const pages = defineDocs({ dir: "content/pages", docs: { schema } });

export default defineConfig({
  mdxOptions: {
    /**
     * Highlighting happens at build time and ships zero client JavaScript. Both themes
     * are emitted as CSS variables so a single pre-rendered block serves light and dark
     * without a second copy of the markup.
     */
    rehypePlugins: (plugins) => [
      [
        rehypePrettyCode,
        {
          theme: { light: "github-light", dark: "github-dark-dimmed" },
          defaultLang: "text",
          keepBackground: false,
        },
      ],
      ...plugins,
    ],
    rehypeCodeOptions: false,
  },
});
