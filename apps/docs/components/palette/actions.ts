import { type PaletteAction, createActionRegistry } from "@osctf/ui/palette";
import { buildMcpConfig } from "@osctf/agent";
import { siteNav, walkLinks } from "@osctf/content";

import { getPagePayloads } from "@/components/copy/payload-store";

export interface ActionContext {
  navigate: (href: string) => void;
  toggleTheme: () => void;
  /** Site path of the page the reader is on, for page-scoped actions. */
  pathname: string;
  /** Absolute site origin, from the one domain helper. */
  siteUrl: string;
}

/** Copy, and report back — a returned string is shown as inline confirmation. */
async function copy(text: string, confirmation: string): Promise<string> {
  await navigator.clipboard.writeText(text);
  return confirmation;
}

/**
 * Every command the palette offers.
 *
 * Adding one is a single `register()` call in this file — the palette component renders
 * whatever the registry holds and has no knowledge of any individual command. Nothing
 * here edits a component.
 *
 * Navigation actions are DERIVED from the navigation tree, so a page added to
 * `packages/content` becomes reachable from the palette with no edit at all.
 */
export function buildActions(ctx: ActionContext): PaletteAction[] {
  const registry = createActionRegistry();

  registry.register({
    id: "nav:home",
    label: "Go home",
    group: "Navigate",
    shortcut: "g h",
    keywords: ["landing", "start"],
    run: () => {
      ctx.navigate("/");
      return undefined;
    },
  });

  registry.register({
    id: "nav:docs",
    label: "Go to docs",
    group: "Navigate",
    shortcut: "g d",
    keywords: ["documentation", "index"],
    run: () => {
      ctx.navigate("/docs");
      return undefined;
    },
  });

  registry.register({
    id: "nav:api",
    label: "Go to API reference",
    group: "Navigate",
    shortcut: "g a",
    keywords: ["endpoints", "openapi", "rest", "http"],
    run: () => {
      ctx.navigate("/api");
      return undefined;
    },
  });

  registry.register({
    id: "nav:changelog",
    label: "Go to changelog",
    group: "Navigate",
    shortcut: "g c",
    keywords: ["releases", "versions", "history"],
    run: () => {
      ctx.navigate("/changelog");
      return undefined;
    },
  });

  registry.register({
    id: "nav:roadmap",
    label: "Go to roadmap",
    group: "Navigate",
    shortcut: "g r",
    keywords: ["plans", "phases", "future", "shipped"],
    run: () => {
      ctx.navigate("/roadmap");
      return undefined;
    },
  });

  registry.register({
    id: "nav:keyboard",
    label: "Show keyboard shortcuts",
    group: "Navigate",
    shortcut: "?",
    keywords: ["shortcuts", "keys", "help", "bindings"],
    run: () => {
      ctx.navigate("/docs/keyboard");
      return undefined;
    },
  });

  for (const link of walkLinks(siteNav.nodes)) {
    registry.register({
      id: `page:${link.href}`,
      label: link.title,
      group: "Pages",
      detail: link.href,
      keywords: link.href.split(/[/-]/).filter(Boolean),
      run: () => {
        ctx.navigate(link.href);
        return undefined;
      },
    });
  }

  // ---- Copy -------------------------------------------------------------------------
  //
  // The page payloads are published by the page itself, so these copy exactly what the `.`
  // key and the page control copy. An action that assembled its own would be a second
  // implementation with a second chance to drift.
  const payloads = getPagePayloads();

  registry.register({
    id: "copy:page",
    label: "Copy page as markdown for an AI",
    group: "Copy",
    shortcut: ".",
    detail: "With a provenance header",
    keywords: ["markdown", "clipboard", "llm", "paste", "context"],
    available: payloads !== null,
    run: () => copy(payloads?.page ?? "", "Copied"),
  });

  registry.register({
    id: "copy:link",
    label: "Copy link to this page",
    group: "Copy",
    keywords: ["url", "share", "permalink"],
    available: payloads !== null,
    run: () => copy(payloads?.url ?? "", "Copied"),
  });

  registry.register({
    id: "copy:mcp",
    label: "Copy MCP server config",
    group: "Copy",
    detail: "JSON, for any MCP client",
    keywords: ["agent", "claude", "model context protocol", "json"],
    run: () => copy(buildMcpConfig(ctx.siteUrl).json, "Copied"),
  });

  registry.register({
    id: "copy:mcp-cli",
    label: "Copy the claude mcp add command",
    group: "Copy",
    detail: "One line",
    keywords: ["agent", "claude", "cli", "model context protocol"],
    run: () => copy(buildMcpConfig(ctx.siteUrl).cli, "Copied"),
  });

  registry.register({
    id: "open:source",
    label: "Open this page's source on GitHub",
    group: "Copy",
    detail: "The file in the platform repository",
    keywords: ["github", "edit", "source", "repository"],
    available: payloads?.sourceUrl != null,
    run: () => {
      window.open(payloads?.sourceUrl ?? "", "_blank", "noopener,noreferrer");
      return undefined;
    },
  });

  registry.register({
    id: "theme:toggle",
    label: "Toggle theme",
    group: "Preferences",
    shortcut: "t",
    keywords: ["dark", "light", "appearance", "contrast"],
    run: () => {
      ctx.toggleTheme();
      return undefined;
    },
  });

  return registry.all();
}
