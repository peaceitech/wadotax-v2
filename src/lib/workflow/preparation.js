/*
 * Where the preparation of a case stands. Three facts stay apart, and none of
 * them implies another:
 *   work      the engagement's stage: in progress, waiting, completed
 *   review    an independent person approved one revision of the work
 *   filing    the return may be, or was, sent to the CRA
 * Billing plays no part in any of them.
 */

// Services that end in a return filed with the CRA, which the customer must
// authorize. A letter, a form or bookkeeping ends with the approved work.
export const filesWithCra = (service) =>
  ["personal_t1", "corporate_t2", "gst_hst"].includes(service);

export const isConfirmed = ({ decision }) => decision === "confirmed";
export const isFlagged = ({ decision }) =>
  ["correction", "follow_up"].includes(decision);

// Every check needs its own decision, and nothing may be open.
export const isReadyForReview = (checks) =>
  checks.length > 0 &&
  checks.every((item) => isConfirmed(item) && !item.blockers.length);

// `signature` is the verified one that authorizes the revision, or null. A
// record without it does not count, however and whenever it was made.
export const isAuthorized = (record, signature) =>
  Boolean(signature && record?.authorization?.recordedAt) &&
  record.authorization.revision === record.revision &&
  record.authorization.signatureId === signature.id;

/*
 * The state shown to staff. `record` holds the recorded step, and `stage`
 * the engagement's own. Approval and authorization count only for the
 * revision they were given for.
 */
export function getPreparationState({ record, engagement, signature }) {
  if (engagement.closedAt) return "completed";
  if (!record || !["in_progress", "awaiting_reply"].includes(engagement.stage))
    return "not_started";
  if (record.state !== "approved") return record.state;
  if (!filesWithCra(engagement.service)) return "approved";
  return isAuthorized(record, signature)
    ? "ready_to_file"
    : "awaiting_authorization";
}

// No step here sends anything to the CRA, so nothing goes past "ready_to_file".
export function getFilingStatus(engagement, state) {
  if (!filesWithCra(engagement.service)) return "not_applicable";
  if (engagement.closedAt) return "not_tracked";
  return state === "ready_to_file" ? "ready_to_file" : "not_filed";
}

const views = {
  all: () => true,
  preparing: (state) => ["not_started", "preparing"].includes(state),
  in_review: (state) => state === "in_review",
  authorization: (state) => state === "awaiting_authorization",
  approved: (state) => ["approved", "ready_to_file"].includes(state),
};
export const isInPreparationView = (view, state) => views[view](state);
