export const THEMES = ["light", "dark", "system"] as const;
export type ThemePreference = (typeof THEMES)[number];

/** localStorage key. Named so a future second application in this workspace shares it. */
export const THEME_STORAGE_KEY = "osctf-theme";

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === "string" && (THEMES as readonly string[]).includes(value);
}

/**
 * The inline script that resolves the theme BEFORE first paint.
 *
 * It must run synchronously in `<head>`: anything deferred produces a flash of the
 * wrong theme on every navigation, which is the single most common way a
 * `prefers-color-scheme` implementation is visibly broken. Kept to one expression so it
 * can be hashed for a strict Content-Security-Policy that permits no `unsafe-inline`.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var k=${JSON.stringify(
  THEME_STORAGE_KEY,
)};var s=localStorage.getItem(k);var d=s==="dark"||((!s||s==="system")&&matchMedia("(prefers-color-scheme: dark)").matches);var c=document.documentElement.classList;c.toggle("dark",d);c.toggle("light",!d);}catch(e){}})();`;
