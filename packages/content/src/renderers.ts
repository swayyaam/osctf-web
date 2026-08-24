import { Registry } from "@osctf/registry";

import type { Page, PageKind } from "./page";

/**
 * A rendering strategy per content kind. The docs layout asks the registry which
 * renderer handles a page and delegates; it contains no branch on kind, so a new kind
 * of page is a new renderer file and a registration, with no layout edit.
 *
 * The renderer type is generic in its output so this package stays free of React —
 * `@osctf/ui` and `apps/docs` supply the element type.
 */
export interface PageRenderer<Output> {
  readonly id: PageKind;
  render(page: Page): Output;
}

export function createRendererRegistry<Output>(): Registry<PageRenderer<Output>> {
  return new Registry<PageRenderer<Output>>("page-renderer");
}
