/*
 * What customers may learn about their own work. It is limited on purpose: no
 * notes, names of staff, holds, flags or reasons from inside the team.
 */
export const customerSteps = [
  "intake",
  "documents",
  "preparation",
  "review",
  "completed",
];

// { step, status } for customerStepLabels and customerStatusLabels.
// `signature` is the state of the latest request to sign, if there is one.
export function getCustomerProgress(
  { closedAt, status, intake, preparation },
  signature,
) {
  const at = (step, code) => ({ step, status: code });
  if (closedAt) return at("completed", "completed");
  if (["inquiry", "intake"].includes(status))
    return at(
      "intake",
      intake.state === "submitted"
        ? "checking_information"
        : "needs_information",
    );
  if (status === "follow_up") return at("intake", "checking_information");
  if (status === "missing_documents") return at("documents", "needs_documents");
  if (status === "review") return at("documents", "checking_documents");
  if (status === "awaiting_reply") return at("preparation", "needs_reply");
  return (
    {
      in_review: at("review", "reviewing"),
      // Nothing to ask for while it is open what this return needs.
      awaiting_authorization: at(
        "review",
        preparation?.filingGap
          ? "reviewed"
          : signature === "signed"
            ? "checking_approval"
            : "needs_approval",
      ),
      approved: at("review", "reviewed"),
      ready_to_file: at("review", "reviewed"),
    }[preparation?.state] ?? at("preparation", "preparing")
  );
}

export const getGuestLinkState = (
  { revokedAt, expiresAt, usedAt },
  now = Date.now(),
) =>
  revokedAt
    ? "revoked"
    : Date.parse(expiresAt) <= now
      ? "expired"
      : usedAt
        ? "used"
        : "active";
