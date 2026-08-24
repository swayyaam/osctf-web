import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merge class names, letting a later Tailwind utility win over an earlier one in the
 * same group. Used INSIDE a primitive to combine its variant classes; it is not a
 * licence for call sites to pass classes in — that is what `osctf/no-classname-on-primitives`
 * exists to prevent.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
