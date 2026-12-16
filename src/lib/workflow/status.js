import { getOpenQuestions } from "./intake.js";

/*
 * Status of an engagement before preparation. The rules are checked in order.
 * "ready" means preparation can start. It never means authorization to file.
 *
 * The server's result is authoritative. Use this in the browser only to
 * preview unsaved changes.
 */
export function getEngagementStatus({
  identityVerified,
  intakeConfirmed,
  onHold,
  questions,
  answers,
  requirementStatuses,
}) {
  if (!identityVerified || !intakeConfirmed) return "intake";
  if (onHold || getOpenQuestions(questions, answers).length) return "follow_up";
  if (requirementStatuses.includes("received")) return "review";
  return requirementStatuses.every((status) =>
    ["accepted", "not_needed"].includes(status),
  )
    ? "ready"
    : "missing_documents";
}
