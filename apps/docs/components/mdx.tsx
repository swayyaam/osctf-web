import type { MDXComponents } from "mdx/types";
import Link from "next/link";

import { Callout } from "./callout";
import { Diagram } from "./diagram";
import { Fact } from "./fact";
import { ApiReference } from "./reference/api-reference";
import { ChallengeExamples } from "./reference/challenge-examples";
import { ChallengeCrossFieldChecks, ChallengeFormat } from "./reference/challenge-format";
import { ChangelogList } from "./reference/changelog-list";
import { ConfigTable } from "./reference/config-table";
import { InvariantsList } from "./reference/invariants-list";
import { MetricsTable } from "./reference/metrics-table";
import { PluginInterfaces } from "./reference/plugin-interfaces";
import { Sizing } from "./reference/sizing";
import { McpConfig } from "./copy/mcp-config";
import { SetupPrompt } from "./copy/setup-prompt";
import { Snippet } from "./copy/snippet";
import { Term, definitionFor } from "./term";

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
  /**
   * Any inline code span naming a configuration variable or a metric becomes a term with
   * its own definition attached.
   *
   * Doing it here rather than asking authors to write a component means it applies to
   * every mention on every page automatically — including the ones nobody remembered to
   * mark up, which are the ones a reader is most likely to be confused by.
   */
  code: ({ children, ...props }) => {
    if (typeof children === "string" && definitionFor(children) !== null) {
      return <Term name={children} />;
    }
    return <code {...props}>{children}</code>;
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

  // Generated reference surfaces. Each renders one sync artifact and nothing else, so a
  // page that wants one writes a single tag rather than a table of numbers.
  ApiReference,
  ChallengeCrossFieldChecks,
  ChallengeExamples,
  ChallengeFormat,
  ChangelogList,
  ConfigTable,
  InvariantsList,
  MetricsTable,
  PluginInterfaces,
  Sizing,

  // Copy surfaces. Payloads are built on the server from the same corpus everything else
  // reads, so what a button copies cannot drift from what the page says.
  McpConfig,
  SetupPrompt,
  Snippet,
};
