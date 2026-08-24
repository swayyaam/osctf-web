/**
 * The theme surface, as its own entry point.
 *
 * A client component that wants `useTheme` must not reach it through the package barrel:
 * the barrel also re-exports the command palette, and one static import of it pulls cmdk
 * and Radix into whatever chunk the importer lands in — which is how ~25 KB ended up in
 * every page's first load despite the palette being dynamically imported.
 *
 * Narrow entry points are the fix, and they are why the import boundary permits declared
 * subpaths while banning `@osctf/ui/src/...`.
 */
export {
  THEMES,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  type ThemePreference,
  isThemePreference,
} from "./theme";
export { useTheme } from "./use-theme";
