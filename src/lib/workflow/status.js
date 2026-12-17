import { getOpenQuestions } from "./intake.js";

/*
 * Status of an engagement. `reviewsOpen`: staff still have to check an answer. Staff record the stage; while it is "open" the
 * rules below are checked in order.
 * "ready" means preparation can start. It never means authorization to file.
 *
 * The server's result is authoritative. Use this in the browser only to
 * preview unsaved changes.
 */
export function getEngagementStatus({
  stage = "open",
  identityVerified,
  intakeConfirmed,
  onHold,
  reviewsOpen = false,
  questions,
  answers,
  requirementStatuses,
}) {
  if (stage !== "open") return stage;
  if (!identityVerified || !intakeConfirmed) return "intake";
  if (onHold || reviewsOpen || getOpenQuestions(questions, answers).length)
    return "follow_up";
  if (requirementStatuses.includes("received")) return "review";
  return requirementStatuses.every((status) =>
    ["accepted", "not_needed"].includes(status),
  )
    ? "ready"
    : "missing_documents";
}
