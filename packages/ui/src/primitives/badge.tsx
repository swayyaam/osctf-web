import { type VariantProps, cva } from "class-variance-authority";
import type * as React from "react";

import { cn } from "../lib/cn";

/**
 * A status badge is weight and a hairline, never a fill. Four statuses exist and none
 * of them is coloured: a rainbow of pills would make "Design only" read as a feature
 * category rather than as a warning that the code does not exist yet.
 *
 * The distinction is carried by border weight and text weight, in that order:
 * `shipped` is quiet because most things are shipped; `design-only` and `roadmap` are
 * the ones a reader must not miss.
 */
export const badgeVariants = cva(
  "inline-flex items-center rounded-sm border px-1.5 py-0 font-mono text-[11px] " +
    "leading-5 tracking-tight whitespace-nowrap",
  {
    variants: {
      tone: {
        shipped: "border-border text-muted-foreground",
        "in-progress": "border-border text-foreground font-medium",
        "design-only": "border-foreground/40 text-foreground font-semibold",
        roadmap: "border-dashed border-border text-muted-foreground",
        /** Neutral marker used for things that are not a feature status. */
        neutral: "border-border text-muted-foreground",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps): React.JSX.Element {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
