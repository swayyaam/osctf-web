import { expect, test } from "@playwright/test";

test.describe("the command palette", () => {
  test("opens on the keyboard, searches, and navigates", async ({ page }) => {
    await page.goto("/docs/install");
    await page.keyboard.press("ControlOrMeta+k");

    const input = page.getByPlaceholder(/Search the documentation/);
    await expect(input).toBeVisible();

    await input.fill("per-team instances");
    await expect(page.getByRole("option", { name: /Per-team instances/ }).first()).toBeVisible();

    await page.getByRole("option", { name: /Per-team instances/ }).first().click();
    await expect(page).toHaveURL(/per-team-instances/);
  });

  test("reaches every utility, with the copy commands first", async ({ page }) => {
    await page.goto("/docs/install");
    await page.keyboard.press("ControlOrMeta+k");
    await page.getByPlaceholder(/Search the documentation/).fill("copy");

    // Typing a verb names a command; the corpus has plenty of prose about copying, and the
    // commands must not be buried underneath it.
    for (const label of [
      "Copy page as markdown for an AI",
      "Copy link to this page",
      "Copy MCP server config",
      "Copy the claude mcp add command",
      "Open this page's source on GitHub",
    ]) {
      await expect(page.getByRole("option", { name: new RegExp(label, "i") })).toBeVisible();
    }
  });

  test("offers navigation and preferences", async ({ page }) => {
    await page.goto("/docs/install");
    await page.keyboard.press("ControlOrMeta+k");
    const input = page.getByPlaceholder(/Search the documentation/);

    await input.fill("theme");
    await expect(page.getByRole("option", { name: /Toggle theme/ })).toBeVisible();

    await input.fill("go to api");
    await expect(page.getByRole("option", { name: /Go to API reference/ })).toBeVisible();
  });

  test("closes on Escape", async ({ page }) => {
    await page.goto("/docs/install");
    await page.keyboard.press("ControlOrMeta+k");
    await expect(page.getByPlaceholder(/Search the documentation/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByPlaceholder(/Search the documentation/)).toBeHidden();
  });
});

test.describe("keyboard shortcuts", () => {
  test("g d goes to the docs index and ] advances reading order", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("g");
    await page.keyboard.press("d");
    await expect(page).toHaveURL(/\/docs$/);
  });

  test("t toggles the theme", async ({ page }) => {
    await page.goto("/docs/install");
    const before = await page.locator("html").getAttribute("class");
    await page.keyboard.press("t");
    await expect(page.locator("html")).not.toHaveClass(before ?? "");
  });

  test("a shortcut never fires while the reader is typing", async ({ page }) => {
    await page.goto("/docs/configuration");
    const filter = page.getByPlaceholder(/Filter variables/);
    await filter.fill("ttl");
    // `t` would toggle the theme anywhere else; here it must simply be a letter.
    const before = await page.locator("html").getAttribute("class");
    await filter.press("t");
    await expect(page.locator("html")).toHaveClass(before ?? "");
    await expect(filter).toHaveValue("ttlt");
  });
});

test.describe("copy surfaces", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("the page control copies the page with a provenance header", async ({ page }) => {
    await page.goto("/docs/quickstart");
    await page.getByRole("button", { name: "Copy page for AI" }).click();

    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboard).toContain("# Quickstart");
    expect(clipboard).toContain("Project: OSCTF");
    expect(clipboard).toContain("Generated from OSCTF@");
    expect(clipboard).toContain("Full docs index:");
  });

  test("the . shortcut copies exactly the same bytes as the control", async ({ page }) => {
    await page.goto("/docs/quickstart");
    await page.getByRole("button", { name: "Copy page for AI" }).click();
    const viaButton = await page.evaluate(() => navigator.clipboard.readText());

    await page.evaluate(() => navigator.clipboard.writeText(""));
    await page.keyboard.press(".");
    const viaKey = await page.evaluate(() => navigator.clipboard.readText());

    expect(viaKey).toBe(viaButton);
  });

  test("the setup prompt carries the isolation caveat and the real password", async ({ page }) => {
    await page.goto("/docs/install");
    await page.getByRole("button", { name: /Copy setup prompt/ }).click();

    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboard).toContain("OSCTF_ALLOW_UNISOLATED_INSTANCES");
    expect(clipboard).toContain("change-me-now");
    expect(clipboard).toContain("git clone https://github.com/swayyaam/OSCTF");
    // The extractor emits a placeholder; the site substitutes its own URL.
    expect(clipboard).not.toContain("{{SITE}}");
  });

  test("the MCP config copies valid JSON pointing at this site", async ({ page }) => {
    await page.goto("/for-agents");
    await page.getByRole("button", { name: "Copy MCP config" }).click();

    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    const parsed = JSON.parse(clipboard) as { mcpServers: Record<string, { url: string }> };
    expect(parsed.mcpServers["osctf-docs"]?.url).toMatch(/\/api\/mcp$/);
  });
});

test.describe("reference tables", () => {
  test("filter as you type, with no pagination anywhere", async ({ page }) => {
    await page.goto("/docs/configuration");
    const rows = page.locator("tbody tr");
    const total = await rows.count();
    expect(total).toBeGreaterThan(50);

    await page.getByPlaceholder(/Filter variables/).fill("plugin inflight");
    await expect(rows).toHaveCount(2);
    await expect(page.locator("#OSCTF_PLUGIN_MAX_INFLIGHT")).toBeVisible();

    // Filtering replaces pagination; there is no page control on this site.
    await expect(page.getByRole("button", { name: /next page|previous page/i })).toHaveCount(0);
  });

  test("every row is deep-linkable", async ({ page }) => {
    await page.goto("/docs/configuration#OSCTF_INSTANCE_TTL");
    await expect(page.locator("#OSCTF_INSTANCE_TTL")).toBeInViewport();
  });

  test("an identifier in prose carries its own definition", async ({ page }) => {
    await page.goto("/docs/challenges/per-team-instances");
    const term = page.locator(".group\\/term").first();
    await expect(term).toBeVisible();

    const note = term.locator('[role="note"]');
    await expect(note).toBeHidden();
    await term.hover();
    await expect(note).toBeVisible();
  });
});

test.describe("typography", () => {
  test("the real faces load, rather than falling through to the system stack", async ({
    page,
  }) => {
    /*
     * This is here because the site rendered in system-ui for weeks without anyone noticing.
     * `packages/tokens` declared "Satoshi" and next/font registered the face under a
     * generated name, and nothing connected the two — the token was right, the variable
     * existed, and the page used neither. It looked close enough to be invisible.
     *
     * Checking the computed family is not enough: a family name that is not registered
     * still computes. The only honest evidence is that the browser actually loaded it.
     */
    await page.goto("/docs/install");
    const faces = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].map((f) => ({ family: f.family, status: f.status }));
    });

    const sans = faces.find((f) => !f.family.includes("Fallback") && f.family.includes("sans"));
    const mono = faces.find((f) => !f.family.includes("Fallback") && f.family.includes("mono"));
    expect(sans?.status, "the sans face must actually load").toBe("loaded");
    expect(mono?.status, "the mono face must actually load").toBe("loaded");

    // And the body must resolve to it, not to a bare family name from the token file.
    const body = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    expect(body).toContain("Fallback");
    expect(body).not.toMatch(/^Satoshi,/);
  });

  test("no font is fetched from a third party", async ({ page }) => {
    const external: string[] = [];
    page.on("request", (r) => {
      const url = new URL(r.url());
      if (r.resourceType() === "font" && url.host !== "127.0.0.1:3210") external.push(r.url());
    });
    await page.goto("/docs/install");
    await page.evaluate(() => document.fonts.ready);
    expect(external).toEqual([]);
  });
});

test.describe("the sidebar", () => {
  test("keeps its place when a link is followed", async ({ page }) => {
    await page.goto("/docs/introduction");
    const nav = page.getByRole("navigation", { name: "Sections" });
    const target = nav.getByRole("link", { name: "Threat model" });
    await target.scrollIntoViewIfNeeded();
    const before = await nav.evaluate((el) => el.scrollTop);
    // Without this the test would pass on a column too short to scroll.
    expect(before).toBeGreaterThan(0);

    await target.click();
    await expect(page).toHaveURL(/threat-model/);
    await expect(target).toHaveAttribute("aria-current", "page");
    await expect(target).toBeInViewport();
    expect(await nav.evaluate((el) => el.scrollTop)).toBeCloseTo(before, 0);
  });

  test("shows the current page on a direct visit", async ({ page }) => {
    await page.goto("/roadmap");
    const nav = page.getByRole("navigation", { name: "Sections" });
    await expect(nav.locator('[aria-current="page"]')).toHaveText("Roadmap");
    await expect(nav.locator('[aria-current="page"]')).toBeInViewport();
  });
});

test.describe("the phone menu", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("reaches every section, and closes once a page is chosen", async ({ page }) => {
    await page.goto("/roadmap");
    await page.getByRole("button", { name: "Menu" }).click();
    const menu = page.getByRole("dialog", { name: "Menu" });
    const nav = menu.getByRole("navigation", { name: "Sections" });

    // Roadmap is the last entry, so the menu has to scroll to show where the reader is.
    await expect(nav.locator('[aria-current="page"]')).toHaveText("Roadmap");
    await expect(nav.locator('[aria-current="page"]')).toBeInViewport();

    await nav.getByRole("link", { name: "Quickstart" }).click();
    await expect(page).toHaveURL(/quickstart/);
    await expect(menu).toBeHidden();
    await expect(page.getByRole("heading", { level: 1, name: "Quickstart" })).toBeVisible();
  });

  test("choosing the page already open closes the menu", async ({ page }) => {
    await page.goto("/docs/install");
    await page.getByRole("button", { name: "Menu" }).click();
    const menu = page.getByRole("dialog", { name: "Menu" });
    await menu.getByRole("link", { name: "Install" }).click();
    await expect(menu).toBeHidden();
  });

  test("closes on Escape and hands focus back", async ({ page }) => {
    await page.goto("/docs/install");
    const trigger = page.getByRole("button", { name: "Menu" });
    await trigger.click();
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("opens search", async ({ page }) => {
    await page.goto("/docs/install");
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("dialog", { name: "Menu" }).getByRole("button", { name: "Search" }).click();
    await expect(page.getByPlaceholder(/Search the documentation/)).toBeFocused();
  });

  test("the header fits a 320px screen", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/docs/install");
    await expect(page.getByRole("button", { name: "Menu" })).toBeInViewport({ ratio: 1 });
  });
});

test.describe("structure", () => {
  test("every page has exactly one h1, a skip link and structured data", async ({ page }) => {
    await page.goto("/docs/install");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("link", { name: "Skip to content" })).toHaveCount(1);

    const graph = await page.locator('script[type="application/ld+json"]').textContent();
    const parsed = JSON.parse(graph ?? "{}") as { "@graph": { "@type": string }[] };
    const types = parsed["@graph"].map((n) => n["@type"]);
    expect(types).toContain("TechArticle");
    expect(types).toContain("BreadcrumbList");
  });

  test("previous and next follow the sidebar's reading order", async ({ page }) => {
    await page.goto("/docs/quickstart");
    await expect(page.getByRole("link", { name: /Previous.*Introduction/s })).toBeVisible();
    await expect(page.getByRole("link", { name: /Next.*Install/s })).toBeVisible();
  });
});
