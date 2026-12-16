import { useEffect, useState } from "react";

// Search text, filters and page of each list, so that going back to a list
// shows it as it was. Kept in memory only: search text can be a name, so it
// must not reach the address or the browser's storage.
const memory = new Map();

export const getListState = (key) => memory.get(key);
export const forgetLists = () => memory.clear();

export function useListState(key, initial) {
  const [state, setState] = useState(() => memory.get(key) ?? initial);
  useEffect(() => {
    memory.set(key, state);
  }, [key, state]);
  const change = (values) => setState((current) => ({ ...current, ...values }));
  return [state, change];
}
