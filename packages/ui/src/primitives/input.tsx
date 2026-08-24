import type * as React from "react";

import { cn } from "../lib/cn";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

/**
 * A hairline and a caret. No fill, no rounded pill, no icon.
 *
 * Reference tables put one of these above them and nothing else — filtering replaces
 * pagination entirely, so this is the only control a forty-row table needs.
 */
export function Input({ className, type = "text", ...props }: InputProps): React.JSX.Element {
  return (
    <input
      type={type}
      className={cn(
        "h-7 w-full border-b border-border bg-transparent text-sm text-foreground",
        "placeholder:text-muted-foreground focus:border-primary focus:outline-none",
        "transition-colors",
        className,
      )}
      {...props}
    />
  );
}
