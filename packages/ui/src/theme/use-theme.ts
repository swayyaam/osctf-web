"use client";

import { useCallback, useSyncExternalStore } from "react";

import { THEME_STORAGE_KEY, type ThemePreference, isThemePreference } from "./theme";

/**
 * The theme genuinely lives outside React: the head script resolves it onto
 * `<html>` before hydration, the OS can change it while the page is open, and another
 * tab can change the stored preference. Subscribing to it with `useSyncExternalStore`
 * rather than mirroring it into state means there is no mount-time `setState`, no
 * cascading render, and no window in which React's idea of the theme disagrees with
 * the class already painted on the document.
 */
const THEME_EVENT = "osctf:theme";

function notify(): void {
  window.dispatchEvent(new Event(THEME_EVENT));
}

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onMedia = (): void => {
    // Following the OS only applies while the reader has not chosen explicitly.
    if (readPreference() === "system") apply("system");
    onChange();
  };
  media.addEventListener("change", onMedia);
  window.addEventListener(THEME_EVENT, onChange);
  // Another tab changing the preference should move this one too.
  window.addEventListener("storage", onChange);
  return () => {
    media.removeEventListener("change", onMedia);
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readResolved(): "light" | "dark" {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function readPreference(): ThemePreference {
  const stored = localStorage.getItem(THEME_STORAGE_KEY);
  return isThemePreference(stored) ? stored : "system";
}

/**
 * The server has no theme to report and must not guess: rendering "dark" on the server
 * and "light" on the client is precisely the hydration mismatch the head script exists
 * to prevent. Both snapshots below are the neutral default, and the first client read
 * corrects them from the DOM.
 */
const serverResolved = (): "light" | "dark" => "light";
const serverPreference = (): ThemePreference => "system";

function apply(preference: ThemePreference): void {
  const dark =
    preference === "dark" ||
    (preference === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const list = document.documentElement.classList;
  list.toggle("dark", dark);
  list.toggle("light", !dark);
}

export function useTheme(): {
  preference: ThemePreference;
  resolved: "light" | "dark";
  setPreference: (next: ThemePreference) => void;
  toggle: () => void;
} {
  const resolved = useSyncExternalStore(subscribe, readResolved, serverResolved);
  const preference = useSyncExternalStore(subscribe, readPreference, serverPreference);

  const setPreference = useCallback((next: ThemePreference) => {
    localStorage.setItem(THEME_STORAGE_KEY, next);
    apply(next);
    notify();
  }, []);

  const toggle = useCallback(() => {
    setPreference(readResolved() === "dark" ? "light" : "dark");
  }, [setPreference]);

  return { preference, resolved, setPreference, toggle };
}
