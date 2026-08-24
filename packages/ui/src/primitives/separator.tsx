import type * as React from "react";

import { cn } from "../lib/cn";

export interface SeparatorProps extends React.HTMLAttributes<HTMLHRElement> {
  orientation?: "horizontal" | "vertical";
}

/**
 * A hairline. This is the only device the design has for separating regions — there are
 * no cards, no boxes and no filled panels anywhere on the site, so this element does
 * the work all three would otherwise do.
 */
export function Separator({
  className,
  orientation = "horizontal",
  ...props
}: SeparatorProps): React.JSX.Element {
  return (
    <hr
      aria-orientation={orientation}
      className={cn(
        "border-0 bg-border",
        orientation === "horizontal" ? "h-px w-full" : "h-full w-px",
        className,
      )}
      {...props}
    />
  );
}
