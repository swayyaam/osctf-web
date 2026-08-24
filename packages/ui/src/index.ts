/**
 * @osctf/ui — presentational primitives and the application frame.
 *
 * This package knows nothing about what it is presenting. It has no reference to
 * routing, to content, or to any particular application in this workspace; every
 * component takes what it needs as props. That is what lets a second surface reuse the
 * frame rather than fork it.
 *
 * Colour, type, space and motion all come from `@osctf/tokens` as CSS custom
 * properties. No component in here declares a value.
 */
export { cn } from "./lib/cn";

export { Badge, type BadgeProps, badgeVariants } from "./primitives/badge";
export { Input, type InputProps } from "./primitives/input";
export {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./primitives/table";
export {
  ReferenceTable,
  type ReferenceHeader,
  type ReferenceRow,
  type ReferenceTableProps,
} from "./reference/reference-table";
export { Button, type ButtonProps, buttonVariants } from "./primitives/button";
export { Separator, type SeparatorProps } from "./primitives/separator";

export { AppShell, type AppShellProps } from "./layout/app-shell";

/*
 * The palette is deliberately ABSENT from this barrel.
 *
 * Re-exporting it here pulls cmdk and Radix into the client graph of anything that
 * imports this package — including a server component, because a `"use client"` module
 * reached through a barrel still becomes a client reference. That put ~25 KB into every
 * page's first load while the palette itself was correctly code-split.
 *
 * It lives at `@osctf/ui/palette`, which only the dynamic import reaches.
 */

export {
  THEMES,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  type ThemePreference,
  isThemePreference,
} from "./theme/theme";
export { useTheme } from "./theme/use-theme";
