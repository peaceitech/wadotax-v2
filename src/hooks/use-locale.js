import { useSyncExternalStore } from "react";

const KEY = "wadotax-locale";
const locales = ["en", "fr"];
const fallback = "en";

// Used when the browser blocks storage, so that switching still works.
let current = fallback;
const listeners = new Set();

function read() {
  try {
    const saved = window.localStorage.getItem(KEY);
    if (saved !== null) return locales.includes(saved) ? saved : fallback;
  } catch {
    // Storage is blocked.
  }
  return current;
}

function subscribe(listener) {
  listeners.add(listener);
  // Keeps other open tabs in the same language.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function setLocale(locale) {
  current = locale;
  try {
    window.localStorage.setItem(KEY, locale);
  } catch {
    // Storage is blocked or full. The choice lasts until refresh.
  }
  listeners.forEach((listener) => listener());
}

/*
 * The customer's language, remembered in this browser.
 * The server does not know it, so pages are first sent in English.
 */
export function useLocale() {
  return [useSyncExternalStore(subscribe, read, () => fallback), setLocale];
}
