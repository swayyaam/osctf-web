import { toPlainText } from "./markdown";

/**
 * `/llms.txt` and `/llms-full.txt`.
 *
 * Both are GENERATED from the same content source the site renders, so neither can fall
 * out of sync with the pages. That is the whole point: a hand-maintained index of a
 * forty-page site is an index that is wrong within a month, and an agent has no way to
 * tell that it is reading a stale one.
 */

export interface LlmsPage {
  /** Site path with a leading slash, e.g. `/docs/install`. */
  readonly path: string;
  readonly title: string;
  /** One line. This is what an agent reads to decide whether to fetch the page. */
  readonly description: string;
  /** Section it sits under, for grouping. */
  readonly section: string;
  /** The page's markdown, for the full corpus. */
  readonly markdown: string;
  /** Repo-relative path in the platform these facts came from, when there is one. */
  readonly sourceFile?: string;
}

export interface LlmsContext {
  /** Absolute site origin. Passed in — this package contains no hostname. */
  readonly siteUrl: string;
  readonly repo: string;
  readonly commit: string;
  readonly shortCommit: string;
  /** ISO date of the sync. */
  readonly syncedAt: string;
}

const SUMMARY =
  "OSCTF is an open-source, self-hostable platform for running cybersecurity competitions, " +
  "labs and training on infrastructure you control. It is one Go binary alongside Postgres, " +
  "Redis and S3-compatible storage, and it covers an event end to end: authoring challenges, " +
  "accepting flags, scoring, and a live scoreboard. Its distinguishing feature is per-team " +
  "isolated challenge instances — a container challenge is deployed once per team, on its own " +
  "network, with a flag unique to that team, which makes flag sharing detectable rather than " +
  "invisible.";

/**
 * Two constraints that decide whether the platform fits an environment.
 *
 * They are repeated in BOTH files, near the top, on purpose. An agent that reads only the
 * index and then acts is the case worth designing for, and both of these can cost somebody
 * an event: one silently removes the isolation guarantee, and the other is root-equivalent
 * access to a host.
 */
const CONSTRAINTS = [
  "Per-team network isolation is enforced on NATIVE LINUX Docker only. On Docker Desktop " +
    "(macOS/Windows) container challenges are REFUSED by design, and unverified isolation " +
    "counts as refused. The only override is OSCTF_ALLOW_UNISOLATED_INSTANCES=true, which is " +
    "for local trials and must never be set for a real event.",
  "The platform mounts the host Docker socket, which is root-equivalent on the host. It " +
    "belongs on a dedicated virtual machine.",
  "The default admin password is `change-me-now` and must be changed before the platform is " +
    "reachable by anyone.",
];

/** Group pages by section, preserving the order they were given in. */
function bySection(pages: readonly LlmsPage[]): [string, LlmsPage[]][] {
  const groups = new Map<string, LlmsPage[]>();
  for (const page of pages) {
    const list = groups.get(page.section);
    if (list) list.push(page);
    else groups.set(page.section, [page]);
  }
  return [...groups];
}

/**
 * The curated index, in the llms.txt convention: an H1 name, a blockquote summary, then
 * linked sections.
 */
export function buildLlmsTxt(pages: readonly LlmsPage[], ctx: LlmsContext): string {
  const lines: string[] = [
    "# OSCTF",
    "",
    `> ${SUMMARY}`,
    "",
    `Source: ${ctx.repo} · Documentation generated from OSCTF@${ctx.shortCommit} · ${ctx.syncedAt}`,
    "",
    "## Read this before acting",
    "",
    ...CONSTRAINTS.map((c) => `- ${c}`),
    "",
    `Every page below is also available as raw markdown by appending \`.md\`, and the whole`,
    `corpus is at ${ctx.siteUrl}/llms-full.txt.`,
    "",
  ];

  for (const [section, items] of bySection(pages)) {
    lines.push(`## ${section}`, "");
    for (const page of items) {
      lines.push(`- [${page.title}](${ctx.siteUrl}${page.path}.md): ${page.description}`);
    }
    lines.push("");
  }

  lines.push(
    "## Machine interfaces",
    "",
    `- [MCP server](${ctx.siteUrl}/api/mcp): search the docs, read a page, look up a`,
    `  configuration variable or an endpoint, and get install instructions for a given OS.`,
    `- [Search API](${ctx.siteUrl}/api/search?q=flag): JSON search over the same index.`,
    `- [Agent guide](${ctx.siteUrl}/for-agents): how to point an agent at this site.`,
    "",
  );

  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n")}\n`;
}

/**
 * A rough token count, for the header.
 *
 * Deliberately approximate and labelled as such. An agent budgeting a context window needs
 * an order of magnitude, and four characters per token is close enough for that while being
 * a number anyone can check rather than a tokeniser dependency nobody can audit.
 */
export function approximateTokens(text: string): number {
  return Math.round(text.length / 4);
}

/**
 * The entire corpus as one document, with page boundaries marked.
 *
 * This is what somebody pastes into a context window, so the header states its own size
 * first — an agent that cannot afford it should be able to tell before reading the rest.
 */
export function buildLlmsFullTxt(pages: readonly LlmsPage[], ctx: LlmsContext): string {
  const body = pages
    .map((page) => {
      const header = [
        "=".repeat(78),
        `PAGE: ${page.title}`,
        `URL: ${ctx.siteUrl}${page.path}`,
        ...(page.sourceFile === undefined ? [] : [`SOURCE: ${ctx.repo}/blob/${ctx.commit}/${page.sourceFile}`]),
        "=".repeat(78),
      ].join("\n");
      return `${header}\n\n${toPlainText(page.markdown)}\n`;
    })
    .join("\n");

  const head = [
    "OSCTF — complete documentation",
    "",
    SUMMARY,
    "",
    `Source: ${ctx.repo}`,
    `Generated from OSCTF@${ctx.shortCommit} on ${ctx.syncedAt}`,
    `Canonical site: ${ctx.siteUrl}`,
    `Pages: ${String(pages.length)}`,
    "",
    "READ THIS BEFORE ACTING",
    ...CONSTRAINTS.map((c) => `  - ${c}`),
    "",
  ].join("\n");

  // Written last so the count includes everything above it, then substituted in.
  const withPlaceholder = `${head}Approximate tokens: {{TOKENS}}\n\n${body}`;
  return withPlaceholder.replace(
    "{{TOKENS}}",
    `~${String(approximateTokens(withPlaceholder))} (four characters per token; an estimate, not a measurement)`,
  );
}
