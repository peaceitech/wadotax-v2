"use client";

import { createContext, useContext, useMemo, useState } from "react";

const PortalContext = createContext(null);
export const usePortal = () => useContext(PortalContext);

// The address of a section, or of the intake of one case.
const portalHref = (section, caseId) =>
  (section === "home" ? "/portal" : `/portal/${section}`) +
  (caseId ? `?case=${caseId}` : "");

/*
 * Stays in place while the customer moves between the sections of the portal.
 * It keeps the last answer of the server, so that a section opens at once and
 * then refreshes, and the message about what was just done.
 */
export function PortalProvider({ hrefOf = portalHref, children }) {
  const [last, remember] = useState(null);
  const [notice, notify] = useState(null);
  const value = useMemo(
    () => ({ hrefOf, last, remember, notice, notify }),
    [hrefOf, last, notice],
  );
  return (
    <PortalContext.Provider value={value}>{children}</PortalContext.Provider>
  );
}
