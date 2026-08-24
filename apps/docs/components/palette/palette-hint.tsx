"use client";

/**
 * The palette's entire visual footprint: one hint, showing the platform's own modifier.
 *
 * It dispatches the same synthetic keystroke the shortcut handler listens for rather than
 * holding open state itself, so there is exactly one place that decides the palette is
 * open. Clicking is a path to the same door, not a second door.
 */
export function PaletteHint(): React.JSX.Element {
  const open = (): void => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "k", metaKey: true, ctrlKey: true, bubbles: true }),
    );
  };

  return (
    <button
      type="button"
      onClick={open}
      aria-label="Open the command palette"
      className="hidden items-center gap-2 rounded-md border border-border px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground sm:flex"
    >
      <span>Search</span>
      <kbd className="font-mono">⌘K</kbd>
    </button>
  );
}
