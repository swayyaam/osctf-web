"use client";

import { useTheme } from "@osctf/ui/theme";

/**
 * An icon-only control with an accessible label. It renders no icon until the client
 * knows which theme is active, so it cannot flash the wrong glyph — the label is what
 * assistive technology reads either way.
 */
export function ThemeToggle(): React.JSX.Element {
  const { resolved, toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${resolved === "dark" ? "light" : "dark"} theme`}
      className="rounded-md px-2 py-1 font-mono text-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      {resolved === "dark" ? "light" : "dark"}
    </button>
  );
}
