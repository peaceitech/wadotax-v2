/*
 * Rules for received documents. A document is one arrival: a file, or a paper
 * copy. A requirement is one item on the checklist of a case. Several
 * documents can answer one requirement.
 */
const views = {
  all: () => true,
  needs_review: ({ status }) => ["to_review", "awaiting_scan"].includes(status),
  unmatched: ({ status }) => status === "unmatched",
  verified: ({ status }) => status === "verified",
  on_hold: ({ status }) => status === "on_hold",
};
export const isInDocumentView = (view, document) => views[view](document);

/*
 * The status of a requirement, from its documents. One verified copy is
 * enough, so rejecting another copy does not open the item again. Receiving
 * something never counts as verified. Without a usable document the recorded
 * status stands: "missing" or "not_needed".
 */
export function getRequirementStatus(documents, recorded) {
  if (documents.some(views.verified)) return "accepted";
  if (documents.some(views.needs_review)) return "received";
  return recorded;
}

// A file that failed its checks, or that is still on paper, has nothing to
// show.
export const hasPreview = ({ status }) =>
  !["on_hold", "awaiting_scan"].includes(status);

// "missing", "requested" or "replacement", for an item that is outstanding.
export const getOutstandingState = ({ requestedAt, replacementReason }) =>
  requestedAt ? "requested" : replacementReason ? "replacement" : "missing";
