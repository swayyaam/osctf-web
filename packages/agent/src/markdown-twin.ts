/**
 * The `.md` twin of a page.
 *
 * Every page is available as raw markdown by appending `.md`, and the HTML route honours
 * `Accept: text/markdown` for the same content. The frontmatter is the point: an agent that
 * fetched this needs to know where it came from and how old it is, and a bare markdown body
 * gives it neither.
 */

export interface TwinInput {
  readonly title: string;
  readonly description: string;
  /** Site path with a leading slash, no extension. */
  readonly path: string;
  readonly markdown: string;
  /** Repo-relative path in the platform these facts came from. */
  readonly sourceFile?: string;
}

export interface TwinContext {
  readonly siteUrl: string;
  readonly repo: string;
  readonly commit: string;
  readonly shortCommit: string;
  /** ISO date of the sync. */
  readonly syncedAt: string;
}

/** YAML-safe single-quoted scalar. */
const q = (s: string): string => `'${s.replace(/'/g, "''")}'`;

export function buildMarkdownTwin(input: TwinInput, ctx: TwinContext): string {
  const frontmatter = [
    "---",
    `title: ${q(input.title)}`,
    `description: ${q(input.description)}`,
    `canonical_url: ${q(`${ctx.siteUrl}${input.path}`)}`,
    ...(input.sourceFile === undefined
      ? []
      : [
          `source_file: ${q(input.sourceFile)}`,
          `source_url: ${q(`${ctx.repo}/blob/${ctx.commit}/${input.sourceFile}`)}`,
        ]),
    `source_repo: ${q(ctx.repo)}`,
    `source_commit: ${q(ctx.commit)}`,
    `last_updated: ${q(ctx.syncedAt)}`,
    "---",
    "",
  ].join("\n");

  return `${frontmatter}${stripFrontmatter(input.markdown).trimStart()}\n`;
}

function stripFrontmatter(markdown: string): string {
  return markdown.replace(/^---\n[\s\S]*?\n---\n/, "");
}

/**
 * The payload behind "Copy page for AI".
 *
 * A provenance header, then the page. The header exists because the most common thing
 * somebody does with this is paste it into a conversation with no other context — so the
 * text has to say what project it is about, where the canonical version lives, and which
 * commit the facts came from, or the model is answering about something it cannot check.
 */
export function buildCopyPayload(input: TwinInput, ctx: TwinContext): string {
  const retrieved = new Date().toISOString().slice(0, 10);

  return [
    `# ${input.title}`,
    `Source: ${ctx.siteUrl}${input.path}`,
    "Project: OSCTF — open-source cybersecurity competition platform",
    `Repository: ${ctx.repo}`,
    `Generated from OSCTF@${ctx.shortCommit} · Retrieved: ${retrieved}`,
    `Full docs index: ${ctx.siteUrl}/llms.txt`,
    "",
    stripFrontmatter(input.markdown).trim(),
    "",
  ].join("\n");
}

/**
 * The MCP configuration snippet, in both the forms people paste.
 *
 * `<siteUrl>` is substituted by the caller from the one domain helper, so moving to a
 * custom domain changes what these say without changing any code.
 */
export function buildMcpConfig(siteUrl: string): { cli: string; json: string } {
  return {
    cli: `claude mcp add --transport http osctf-docs ${siteUrl}/api/mcp`,
    json: `${JSON.stringify({ mcpServers: { "osctf-docs": { url: `${siteUrl}/api/mcp` } } }, null, 2)}\n`,
  };
}
