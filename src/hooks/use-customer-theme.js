import { useSyncExternalStore } from "react";

export const CUSTOMER_THEME_KEY = "wadotax-customer-theme";

// The theme of the portal and guest pages, "light" or "dark". It is kept apart
// from the staff preferences and says nothing about the customer.
let chosen = "light";
const listeners = new Set();

function read() {
  try {
    const saved = window.localStorage.getItem(CUSTOMER_THEME_KEY);
    if (saved) chosen = saved === "dark" ? "dark" : "light";
  } catch {
    // Storage is blocked. Keep what was chosen on this page.
  }
  return chosen;
}
function subscribe(listener) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
function update(theme) {
  chosen = theme;
  try {
    window.localStorage.setItem(CUSTOMER_THEME_KEY, theme);
  } catch {
    // It lasts until the page is refreshed.
  }
  listeners.forEach((listener) => listener());
}

export const useCustomerTheme = () => [
  useSyncExternalStore(subscribe, read, () => "light"),
  update,
];
