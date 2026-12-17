import {
  appointmentsHref,
  customerHref,
  engagementHref,
  folderHref,
  intakeHref,
  preparationHref,
} from "@/features/staff-shell/navigation";

const pages = {
  intake: intakeHref,
  preparation: preparationHref,
  document: folderHref,
  manual: engagementHref,
};

// Where the work behind a task is done.
export function getTaskHref({ source, engagementId, customerId, dueOn }) {
  if (source === "appointment") return appointmentsHref(dueOn);
  return engagementId ? pages[source](engagementId) : customerHref(customerId);
}
