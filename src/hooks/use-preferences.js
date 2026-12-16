import { useSyncExternalStore } from "react";
import {
  PREFERENCES_KEY,
  defaultPreferences,
  parsePreferences,
} from "@/lib/preferences";

// The saved text and its parsed value, so that each read returns one object.
let saved = null;
let current = defaultPreferences;
const listeners = new Set();

function read() {
  let text = saved;
  try {
    text = window.localStorage.getItem(PREFERENCES_KEY);
  } catch {
    // Storage is blocked. Keep what was chosen on this page.
  }
  if (text !== saved) {
    saved = text;
    current = parsePreferences(text);
  }
  return current;
}

function subscribe(listener) {
  listeners.add(listener);
  // Keeps other open tabs the same.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

// Returns false when the browser did not save the change. It then lasts until
// the page is refreshed.
function update(changes) {
  current = { ...read(), ...changes };
  const text = JSON.stringify(current);
  let stored = true;
  try {
    window.localStorage.setItem(PREFERENCES_KEY, text);
    saved = text;
  } catch {
    stored = false;
  }
  listeners.forEach((listener) => listener());
  return stored;
}

// The server does not know the preferences, so pages start with the defaults.
export function usePreferences() {
  const preferences = useSyncExternalStore(
    subscribe,
    read,
    () => defaultPreferences,
  );
  return [preferences, update];
}
