/*
 * Questions and requests that are not a paid service. A ticket belongs to a
 * customer. A case is optional, and can be linked later without losing
 * anything. Entries of the kinds "message" and "reply" are for the customer.
 * A "note" or an "event" never leaves the team.
 */
export const isForCustomer = ({ kind }) => ["message", "reply"].includes(kind);

// A notice from the CRA has a deadline, which a qualified person checks.
export const needsNoticeReview = ({ kind, notice }) =>
  kind === "cra_letter" && !notice?.reviewedAt;

// What the customer sees: "waiting", "answered" or "closed".
export const getTicketProgress = ({ status }, lastEntry) =>
  status === "closed"
    ? "closed"
    : lastEntry?.kind === "reply"
      ? "answered"
      : "waiting";
