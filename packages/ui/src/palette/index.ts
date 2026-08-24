/**
 * The palette, as its own entry point. Everything here is heavy — cmdk, Radix's dialog —
 * and must only ever be reached through a dynamic import.
 */
export {
  type PaletteAction,
  type PaletteSearch,
  type PaletteSearchResult,
  createActionRegistry,
} from "./action";
export { CommandPalette, type CommandPaletteProps } from "./command-palette";
