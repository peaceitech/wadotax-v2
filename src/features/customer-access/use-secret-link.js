import { useEffect, useRef, useState } from "react";
import { useRequest } from "@/hooks/use-request";

// Reads the secret from the address and takes it out, so that it does not
// stay in the history, a bookmark or a screenshot.
function takeSecret() {
  const { hash, pathname, search } = window.location;
  if (hash.length < 2) return null;
  window.history.replaceState(null, "", pathname + search);
  return decodeURIComponent(hash.slice(1));
}

/*
 * Opens a private link once, and then reads what it opened. `open` exchanges
 * { token } for a session, and `read` uses that session. `token` is given
 * only by a demonstration.
 */
export function useSecretLink({ token, open, read }) {
  const secret = useRef(token);
  const opened = useRef(false);
  const [round, setRound] = useState(0);
  const request = useRequest(async (signal) => {
    secret.current ??= takeSecret();
    if (opened.current || !secret.current) return read({}, { signal });
    const link = await open({ token: secret.current }, { signal });
    opened.current = true;
    return link;
  }, String(round));
  // Another link pasted into this tab changes only the part after the #.
  useEffect(() => {
    const openNext = () => {
      if (window.location.hash.length < 2) return;
      secret.current = null;
      opened.current = false;
      setRound((current) => current + 1);
    };
    window.addEventListener("hashchange", openNext);
    return () => window.removeEventListener("hashchange", openNext);
  }, []);
  return request;
}
