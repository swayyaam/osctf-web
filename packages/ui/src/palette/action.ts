import { Registry } from "@osctf/registry";

/**
 * One command the palette can run.
 *
 * The palette renders whatever is registered and knows nothing about any particular
 * command — adding one is a single `register()` call at the composition layer, with no
 * edit to the palette component. That is the whole reason this type exists separately
 * from the component that renders it.
 */
export interface PaletteAction {
  /** Stable id. Used for React keys and for telling two same-labelled actions apart. */
  readonly id: string;
  /** What the reader sees. Imperative and short: "Copy page as markdown". */
  readonly label: string;
  /**
   * Extra terms that should match this action. The label is already searched; this is for
   * the words someone would actually type — "dark" and "light" for the theme toggle.
   */
  readonly keywords?: readonly string[];
  /** Heading this action appears under. Groups render in first-registration order. */
  readonly group: string;
  /** Rendered right-aligned, e.g. `g d` or `.`. Display only — binding is separate. */
  readonly shortcut?: string;
  /** Secondary line, for an action whose effect is not obvious from its label. */
  readonly detail?: string;
  /**
   * Do the thing. Returning a string shows it as transient inline confirmation in the
   * palette — this is how copy actions acknowledge, since the design has no toasts.
   * Returning nothing closes the palette immediately.
   */
  run: () => string | undefined | Promise<string | undefined>;
  /** When false, the action is not offered. Used for controls that need a current page. */
  readonly available?: boolean;
}

export function createActionRegistry(): Registry<PaletteAction> {
  return new Registry<PaletteAction>("palette-action");
}

/** Everything the palette needs in order to search beyond its own action list. */
export interface PaletteSearchResult {
  readonly id: string;
  /** Page or row title. */
  readonly title: string;
  /** Where it sits, e.g. `Operations › Monitoring`. */
  readonly context: string;
  /** A matching line from the body, already trimmed to a sensible length. */
  readonly excerpt?: string;
  readonly href: string;
  /** Grouping label: "Pages", "Configuration", "API", "Metrics". */
  readonly group: string;
}

export type PaletteSearch = (query: string) => Promise<PaletteSearchResult[]>;
