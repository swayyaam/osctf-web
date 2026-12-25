"use client";

import { useRef, useState } from "react";

import { openPalette } from "./palette/palette-hint";
import { SiteNav } from "./site-nav";

/**
 * The sidebar's tree, and search, for a screen too narrow to show either.
 *
 * A native modal `<dialog>` supplies the focus trap, Escape, and returning focus to the
 * trigger. An overlay library would do the same and put itself in every page's first load.
 */
export function SiteMenu(): React.JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  // The tree is mounted only while open: it is a second copy of the sidebar, and mounting
  // it into a visible dialog is what lets it measure and scroll to the current page.
  const [open, setOpen] = useState(false);

  const close = (): void => {
    dialog.current?.close();
  };

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal();
          setOpen(true);
        }}
        className="rounded-md px-2 py-1 text-sm text-foreground md:hidden"
      >
        Menu
      </button>

      <dialog
        ref={dialog}
        aria-label="Menu"
        onClose={() => {
          setOpen(false);
        }}
        className="m-0 h-dvh max-h-none w-full max-w-none flex-col bg-background text-foreground open:flex"
      >
        {open ? (
          <>
            <div className="flex h-14 shrink-0 items-center gap-4 border-b border-border px-4">
              <button
                type="button"
                onClick={() => {
                  close();
                  openPalette();
                }}
                className="h-9 flex-1 rounded-md border border-border px-3 text-left text-sm text-muted-foreground"
              >
                Search
              </button>
              <button type="button" onClick={close} className="rounded-md px-2 py-1 text-sm">
                Close
              </button>
            </div>
            <nav
              aria-label="Sections"
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 py-6 pr-4"
              // Following a link to the page already open changes no route, so nothing else
              // would close the menu.
              onClick={(event) => {
                if ((event.target as Element).closest("a")) close();
              }}
            >
              <SiteNav density="touch" />
            </nav>
          </>
        ) : null}
      </dialog>
    </>
  );
}
