import { describe, expect, it } from "vitest";

import { approximateTokens, buildLlmsFullTxt, buildLlmsTxt, type LlmsPage } from "../src/llms";
import { buildCopyPayload, buildMarkdownTwin, buildMcpConfig } from "../src/markdown-twin";
import { createToolRegistry } from "../src/tools/index";
import type { ToolContext } from "../src/tools/context";
import type { SearchHit } from "../src/search";

const CTX = {
  siteUrl: "https://docs.example",
  repo: "https://github.com/swayyaam/OSCTF",
  commit: "ad1c59c9338b9209edc0dc8bd10000261b2ce5b8",
  shortCommit: "ad1c59c",
  syncedAt: "2026-08-24",
};

const PAGES: LlmsPage[] = [
  {
    path: "/docs/install",
    title: "Install",
    description: "A full installation on a dedicated Linux host.",
    section: "Getting started",
    markdown: "---\ntitle: Install\n---\n\nRecord the **Docker** group id.\n",
    sourceFile: "docs/guides/install.md",
  },
  {
    path: "/docs/operations/monitoring",
    title: "Monitoring",
    description: "Every metric OSCTF exposes.",
    section: "Operations",
    markdown: "---\ntitle: Monitoring\n---\n\nThe `osctf_instances` gauge.\n",
  },
];

describe("llms.txt", () => {
  const text = buildLlmsTxt(PAGES, CTX);

  it("follows the convention: a name, a summary blockquote, then linked sections", () => {
    expect(text.startsWith("# OSCTF\n")).toBe(true);
    expect(text).toMatch(/^> OSCTF is an open-source/m);
    expect(text).toContain("## Getting started");
    expect(text).toContain("## Operations");
  });

  it("links the markdown twin, not the HTML page", () => {
    expect(text).toContain("(https://docs.example/docs/install.md)");
  });

  it("states the two constraints that can cost somebody an event", () => {
    // An agent that reads only the index and then acts is the case worth designing for.
    expect(text).toMatch(/NATIVE LINUX Docker only/);
    expect(text).toMatch(/OSCTF_ALLOW_UNISOLATED_INSTANCES/);
    expect(text).toMatch(/root-equivalent/);
  });

  it("stamps the commit it was generated from", () => {
    expect(text).toContain("OSCTF@ad1c59c");
  });

  it("contains no hostname of its own", () => {
    // Every absolute URL comes from the siteUrl passed in.
    const foreign = [...text.matchAll(/https?:\/\/[\w.-]+/g)]
      .map((m) => m[0])
      .filter((u) => !u.startsWith("https://docs.example") && !u.startsWith("https://github.com"));
    expect(foreign).toEqual([]);
  });
});

describe("llms-full.txt", () => {
  const text = buildLlmsFullTxt(PAGES, CTX);

  it("declares its own size before the corpus, so an agent can budget", () => {
    const head = text.slice(0, text.indexOf("====="));
    expect(head).toMatch(/Approximate tokens: ~\d+/);
    expect(head).toMatch(/an estimate, not a measurement/);
  });

  it("marks page boundaries with the URL and the source file", () => {
    expect(text).toContain("PAGE: Install");
    expect(text).toContain("URL: https://docs.example/docs/install");
    expect(text).toContain(`SOURCE: ${CTX.repo}/blob/${CTX.commit}/docs/guides/install.md`);
  });

  it("repeats the constraints, because this file is often read alone", () => {
    expect(text).toMatch(/READ THIS BEFORE ACTING/);
    expect(text).toMatch(/NATIVE LINUX Docker only/);
  });

  it("strips markup rather than shipping MDX to a context window", () => {
    expect(text).toContain("Record the Docker group id.");
    expect(text).not.toContain("**Docker**");
  });

  it("estimates tokens at four characters each", () => {
    expect(approximateTokens("a".repeat(400))).toBe(100);
  });
});

describe("markdown twins", () => {
  const twin = buildMarkdownTwin(
    {
      title: "Install",
      description: "A full installation.",
      path: "/docs/install",
      markdown: "---\ntitle: Install\n---\n\nBody here.\n",
      sourceFile: "docs/guides/install.md",
    },
    CTX,
  );

  it("carries the provenance an agent needs to judge the content's age", () => {
    expect(twin).toContain("canonical_url: 'https://docs.example/docs/install'");
    expect(twin).toContain("source_file: 'docs/guides/install.md'");
    expect(twin).toContain(`source_commit: '${CTX.commit}'`);
    expect(twin).toContain("last_updated: '2026-08-24'");
  });

  it("replaces the page's own frontmatter rather than nesting a second block", () => {
    expect([...twin.matchAll(/^---$/gm)]).toHaveLength(2);
    expect(twin).toContain("Body here.");
  });

  it("escapes a quote in a title rather than producing broken YAML", () => {
    const tricky = buildMarkdownTwin(
      { title: "What's here", description: "d", path: "/x", markdown: "b" },
      CTX,
    );
    expect(tricky).toContain("title: 'What''s here'");
  });
});

describe("the copy payload", () => {
  const payload = buildCopyPayload(
    { title: "Install", description: "d", path: "/docs/install", markdown: "Body here." },
    CTX,
  );

  it("names the project and where the canonical version lives", () => {
    // The common case is a paste with no other context: the text has to stand alone.
    expect(payload).toContain("Project: OSCTF");
    expect(payload).toContain("Source: https://docs.example/docs/install");
    expect(payload).toContain(`Repository: ${CTX.repo}`);
    expect(payload).toContain("Full docs index: https://docs.example/llms.txt");
    expect(payload).toContain("Generated from OSCTF@ad1c59c");
  });
});

describe("the MCP config snippet", () => {
  it("builds both forms from the one site URL", () => {
    const config = buildMcpConfig("https://docs.example");
    expect(config.cli).toBe(
      "claude mcp add --transport http osctf-docs https://docs.example/api/mcp",
    );
    expect(JSON.parse(config.json)).toEqual({
      mcpServers: { "osctf-docs": { url: "https://docs.example/api/mcp" } },
    });
  });
});

// ---------------------------------------------------------------------------------------

const HIT: SearchHit = {
  id: "config:OSCTF_INSTANCE_TTL",
  title: "OSCTF_INSTANCE_TTL",
  context: "time.Duration · 3600s",
  body: "default per-team TTL",
  href: "/docs/configuration#OSCTF_INSTANCE_TTL",
  group: "Configuration",
  weight: 120,
  excerpt: "default per-team TTL",
};

function context(overrides: Partial<ToolContext> = {}): ToolContext {
  return {
    siteUrl: "https://docs.example",
    search: (query) => Promise.resolve(query === "nothing" ? [] : [HIT]),
    page: (path) =>
      path === "/docs/install"
        ? {
            path: "/docs/install",
            title: "Install",
            description: "A full installation.",
            markdown: "Body here.",
            sourceFile: "docs/guides/install.md",
          }
        : null,
    pages: () => [{ path: "/docs/install", title: "Install" }],
    config: [
      {
        name: "OSCTF_INSTANCE_TTL",
        type: "time.Duration",
        default: "3600s",
        required: false,
        doc: "Default per-team TTL.",
        constraints: ["OSCTF_INSTANCE_TTL must be >= 0"],
      },
      {
        name: "OSCTF_BASE_URL",
        type: "string",
        default: null,
        required: true,
        doc: "Public origin.",
        constraints: [],
      },
    ],
    operations: [
      {
        path: "/api/v1/challenges/{slug}/submit",
        method: "POST",
        summary: "Submit a flag",
        description: "",
        operationId: "submitFlag",
        deprecated: false,
        parameters: [{ name: "slug", in: "path", required: true, description: "Challenge slug." }],
        responses: [{ status: "200", description: "Verdict." }],
        security: ["cookieAuth"],
      },
    ],
    metrics: [],
    setupPrompts: {
      linux: "PROMPT for linux. See {{SITE}}/llms.txt.",
      macos: "PROMPT for macos. See {{SITE}}/llms.txt.",
      windows: "PROMPT for windows. See {{SITE}}/llms.txt.",
    },
    provenance: { repo: CTX.repo, shortSha: "ad1c59c", syncedAt: "2026-08-24" },
    ...overrides,
  };
}

const tool = (id: string) => createToolRegistry(context()).get(id);

describe("the MCP tool registry", () => {
  it("registers exactly the documented tools", () => {
    expect(createToolRegistry(context()).ids()).toEqual([
      "search_docs",
      "get_page",
      "get_config_reference",
      "get_api_reference",
      "get_setup_instructions",
    ]);
  });

  it("turns a bad argument into a readable result rather than a transport failure", async () => {
    // A model cannot tell a thrown error from the server being down; a result it can read
    // is the difference between retrying correctly and giving up.
    const result = await tool("get_page").call({});
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/"path" is required/);
  });
});

describe("search_docs", () => {
  it("returns the markdown URL, because that is what an agent should fetch next", async () => {
    const result = await tool("search_docs").call({ query: "ttl" });
    expect(result.text).toContain("https://docs.example/docs/configuration.md");
  });

  it("says so, rather than returning nothing, when there are no matches", async () => {
    const result = await tool("search_docs").call({ query: "nothing" });
    expect(result.isError).toBe(true);
    expect(result.text).toContain("/llms.txt");
  });
});

describe("get_page", () => {
  it("returns markdown with provenance frontmatter", async () => {
    const result = await tool("get_page").call({ path: "docs/install.md" });
    expect(result.text).toContain("canonical_url: 'https://docs.example/docs/install'");
    expect(result.text).toContain("Body here.");
  });

  it("lists what exists when the path misses", async () => {
    // A model handed an empty result guesses; a model handed the real list picks.
    const result = await tool("get_page").call({ path: "/docs/nope" });
    expect(result.isError).toBe(true);
    expect(result.text).toContain("/docs/install");
  });
});

describe("get_config_reference", () => {
  it("returns the full doc comment, not a first sentence", async () => {
    const result = await tool("get_config_reference").call({ filter: "INSTANCE_TTL" });
    expect(result.text).toContain("Default: 3600s");
    expect(result.text).toContain("must be >= 0");
    expect(result.text).toContain("Default per-team TTL.");
  });

  it("says a required variable is required rather than showing no default", async () => {
    const result = await tool("get_config_reference").call({ filter: "BASE_URL" });
    expect(result.text).toMatch(/required — the platform refuses to boot/);
  });
});

describe("get_api_reference", () => {
  it("returns an index rather than every operation when unfiltered", async () => {
    const result = await tool("get_api_reference").call({});
    expect(result.text).toContain("Call again with a path or method");
    expect(result.text).toContain("POST   /api/v1/challenges/{slug}/submit");
  });

  it("expands an operation when filtered", async () => {
    const result = await tool("get_api_reference").call({ path: "submit" });
    expect(result.text).toContain("slug (path, required)");
    expect(result.text).toContain("200 — Verdict.");
    expect(result.text).toContain("Auth: cookieAuth");
  });
});

describe("get_setup_instructions", () => {
  it("substitutes the site URL into the generated prompt", async () => {
    const result = await tool("get_setup_instructions").call({ os: "linux", use_case: "local-trial" });
    expect(result.text).toContain("https://docs.example/llms.txt");
    expect(result.text).not.toContain("{{SITE}}");
  });

  it("REFUSES a real event on macOS before saying anything else", async () => {
    // This is the tool with the most capacity to cause harm. An agent told to "get it
    // working" on Docker Desktop will otherwise find the override and set it, and one team
    // will be able to reach another team's instance.
    const result = await tool("get_setup_instructions").call({ os: "macos", use_case: "real-event" });
    expect(result.text.startsWith("STOP")).toBe(true);
    expect(result.text).toContain("There is no configuration that fixes this");
    expect(result.text).toContain("Use a Linux host");
  });

  it("carries the caveat even for a local trial on a non-Linux host", async () => {
    const result = await tool("get_setup_instructions").call({ os: "windows", use_case: "local-trial" });
    expect(result.text).toMatch(/container challenges will be REFUSED/i);
    expect(result.text).toContain("Do not set OSCTF_ALLOW_UNISOLATED_INSTANCES without asking");
  });

  it("does not lead with a refusal on Linux", async () => {
    const result = await tool("get_setup_instructions").call({ os: "linux", use_case: "real-event" });
    expect(result.text.startsWith("STOP")).toBe(false);
    expect(result.text).toContain("the supported configuration");
  });

  it("rejects an operating system it has no instructions for", async () => {
    const result = await tool("get_setup_instructions").call({ os: "solaris", use_case: "real-event" });
    expect(result.isError).toBe(true);
    expect(result.text).toContain("linux, macos, windows");
  });
});
