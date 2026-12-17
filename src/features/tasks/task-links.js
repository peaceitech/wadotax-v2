import {
  appointmentsHref,
  customerHref,
  engagementHref,
  folderHref,
  intakeHref,
  preparationHref,
  signatureHref,
  ticketHref,
} from "@/features/staff-shell/navigation";

const pages = {
  intake: intakeHref,
  preparation: preparationHref,
  document: folderHref,
  signature: signatureHref,
  manual: engagementHref,
};

// Where the work behind a task is done.
export function getTaskHref(task) {
  const { source, engagementId, customerId, dueOn, ticketId } = task;
  if (source === "appointment") return appointmentsHref(dueOn);
  if (source === "ticket") return ticketHref(ticketId);
  return engagementId ? pages[source](engagementId) : customerHref(customerId);
}
