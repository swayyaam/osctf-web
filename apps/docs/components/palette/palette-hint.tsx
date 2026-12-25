"use client";

export function openPalette(): void {
  window.dispatchEvent(
    new KeyboardEvent("keydown", { key: "k", metaKey: true, ctrlKey: true, bubbles: true }),
  );
}

/**
 * The palette's entire visual footprint: one hint, showing the platform's own modifier.
 *
 * It dispatches the same synthetic keystroke the shortcut handler listens for rather than
 * holding open state itself, so there is exactly one place that decides the palette is
 * open. Clicking is a path to the same door, not a second door.
 */
export function PaletteHint(): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={openPalette}
      /*
       * No aria-label. The accessible name comes from the visible text, which is what makes
       * it CONTAIN that text by construction — a separate label is two strings that can
       * drift, and a voice-control user saying "click Search" needs them not to (WCAG 2.5.3).
       * The shortcut hint is decoration and stays out of the accessibility tree.
       */
      className="hidden items-center gap-2 rounded-md border border-border px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground sm:flex"
    >
      <span>Search</span>
      <kbd aria-hidden className="font-mono">⌘K</kbd>
    </button>
  );
}
