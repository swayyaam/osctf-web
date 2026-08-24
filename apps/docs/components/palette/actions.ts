import { type PaletteAction, createActionRegistry } from "@osctf/ui/palette";
import { siteNav, walkLinks } from "@osctf/content";

export interface ActionContext {
  navigate: (href: string) => void;
  toggleTheme: () => void;
  /** Site path of the page the reader is on, for page-scoped actions. */
  pathname: string;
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
