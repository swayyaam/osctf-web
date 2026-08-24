import { expect, test } from "@playwright/test";

/**
 * The machine-readable surfaces, exercised the way an agent would reach them.
 */
test.describe("agent surfaces", () => {
  test("serves a markdown twin with provenance frontmatter", async ({ request }) => {
    const response = await request.get("/docs/install.md");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/markdown");

    const body = await response.text();
    expect(body).toContain("canonical_url:");
    expect(body).toContain("source_commit:");
    expect(body).toContain("source_file: 'docs/guides/install.md'");
  });

  test("honours Accept: text/markdown on the HTML route", async ({ request }) => {
    // An agent should not have to know this site's `.md` convention to ask for markdown.
    const response = await request.get("/docs/install", {
      headers: { accept: "text/markdown" },
    });
    expect(response.headers()["content-type"]).toContain("text/markdown");
    expect(await response.text()).toContain("canonical_url:");
  });

  test("still serves HTML to a browser", async ({ request }) => {
    const response = await request.get("/docs/install", {
      headers: { accept: "text/html,application/xhtml+xml" },
    });
    expect(response.headers()["content-type"]).toContain("text/html");
  });

  test("llms.txt leads with the constraints that can cost somebody an event", async ({
    request,
  }) => {
    const body = await (await request.get("/llms.txt")).text();
    expect(body.startsWith("# OSCTF")).toBe(true);
    expect(body).toContain("NATIVE LINUX Docker only");
    expect(body).toContain("root-equivalent");
    expect(body).toContain("/llms-full.txt");
  });

  test("llms-full.txt declares its own size before the corpus", async ({ request }) => {
    const body = await (await request.get("/llms-full.txt")).text();
    expect(body).toMatch(/Approximate tokens: ~\d+/);
    expect(body.indexOf("Approximate tokens")).toBeLessThan(body.indexOf("PAGE:"));
  });

  test("search returns the reference row for an exact identifier", async ({ request }) => {
    const response = await request.get("/api/search?q=OSCTF_INSTANCE_TTL&limit=3");
    expect(response.status()).toBe(200);

    const body = (await response.json()) as {
      results: { title: string; group: string; url: string }[];
    };
    expect(body.results[0]?.title).toBe("OSCTF_INSTANCE_TTL");
    expect(body.results[0]?.group).toBe("Configuration");
    expect(body.results[0]?.url).toContain("#OSCTF_INSTANCE_TTL");
  });

  test("search refuses a query too short to mean anything, with a usable message", async ({
    request,
  }) => {
    const response = await request.get("/api/search?q=a");
    expect(response.status()).toBe(400);
    expect(await response.text()).toContain("at least two characters");
  });

  test("the MCP endpoint initializes and lists its tools", async ({ request }) => {
    const call = async (body: unknown): Promise<string> =>
      (
        await request.post("/api/mcp", {
          headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
          data: body,
        })
      ).text();

    const init = await call({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "e2e", version: "1" } },
    });
    expect(init).toContain('"name":"osctf-docs"');

    const list = await call({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
    for (const tool of [
      "search_docs",
      "get_page",
      "get_config_reference",
      "get_api_reference",
      "get_setup_instructions",
    ]) {
      expect(list).toContain(tool);
    }
  });

  test("the MCP setup tool refuses a real event on a host that cannot isolate", async ({
    request,
  }) => {
    const response = await request.post("/api/mcp", {
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
      data: {
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: {
          name: "get_setup_instructions",
          arguments: { os: "macos", use_case: "real-event" },
        },
      },
    });
    const body = await response.text();
    expect(body).toContain("STOP");
    expect(body).toContain("Use a Linux host");
  });

  test("robots allows the crawlers this site wants to be cited by", async ({ request }) => {
    const body = await (await request.get("/robots.txt")).text();
    for (const bot of ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"]) {
      expect(body).toContain(bot);
    }
    expect(body).toContain("Sitemap:");
  });

  test("the sitemap lists every page", async ({ request }) => {
    const body = await (await request.get("/sitemap.xml")).text();
    const count = [...body.matchAll(/<loc>/g)].length;
    expect(count).toBeGreaterThan(30);
    expect(body).toContain("/docs/configuration");
  });
});
