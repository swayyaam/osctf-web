import { Slot } from "@radix-ui/react-slot";
import { type VariantProps, cva } from "class-variance-authority";
import type * as React from "react";

import { cn } from "../lib/cn";

/**
 * A button is text with a hairline. At most one filled button appears on a page, and
 * most pages have none — the filled variant is reserved for the single real action a
 * page offers ("Set up with AI" on the landing page, and little else).
 *
 * Every look this design permits is a NAMED VARIANT here. If a call site needs a button
 * that looks different, the answer is a new variant in this file, not a class at the
 * call site: five slightly different buttons is what that produces.
 */
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md " +
    "text-sm font-medium transition-colors " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring " +
    "disabled:pointer-events-none disabled:opacity-50 " +
    "[&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /** The default: a hairline and a label. */
        outline: "border border-border bg-background text-foreground hover:bg-accent",
        /** The one filled button a page is allowed. */
        solid: "bg-primary text-primary-foreground hover:opacity-90",
        /** No border — for controls sitting inside an existing bordered region. */
        ghost: "text-muted-foreground hover:bg-accent hover:text-foreground",
        /** Reads as a link; used for in-flow actions inside prose. */
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-7 px-2 text-xs",
        md: "h-9 px-3",
        /** Square, for an icon that replaces a word. */
        icon: "size-8",
      },
    },
    defaultVariants: { variant: "outline", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Render as the single child element instead of a `<button>`. */
  asChild?: boolean;
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ButtonProps): React.JSX.Element {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
