import {
  engagementHref,
  folderHref,
  inboxHref,
  intakeHref,
  preparationHref,
} from "@/features/staff-shell/navigation";
import { nextActionLabels } from "@/lib/labels";
import { getNextAction } from "@/lib/workflow/work-queue";

const preparing = {
  in_review: "Review the work",
  awaiting_authorization: "Get authorization",
  approved: "Open preparation",
  ready_to_file: "Open preparation",
};

/*
 * What to do next on a case, as { label, href }. The link opens the place
 * where that is done, so the label is never a promise the page does not keep.
 * Someone who may not do it is offered the same page to read. `can` comes from
 * useStaff().
 */
export function getNextStep(item, can) {
  const action = getNextAction(item);
  const to = (href, label = nextActionLabels[action]) => ({ label, href });
  switch (action) {
    case "intake":
      if (!can("intake.manage")) return to(intakeHref(item.id), "View intake");
      return to(
        intakeHref(item.id),
        item.intake.state === "not_started" ? "Start intake" : undefined,
      );
    case "follow_up":
      return item.onHold
        ? to(engagementHref(item.id), "Check the hold")
        : to(intakeHref(item.id));
    case "missing_documents":
    case "review":
      return to(folderHref(item.id));
    case "ready":
    case "in_progress": {
      const { state, filingGap } = item.preparation;
      // There is nothing to ask for while the filing requirement is open.
      const label =
        filingGap && state === "awaiting_authorization"
          ? "Open preparation"
          : preparing[state];
      return to(
        preparationHref(item.id),
        can("cases.prepare") ? label : "View preparation",
      );
    }
    case "awaiting_reply":
      return to(inboxHref(item.customer.id, item.id));
    default:
      return to(engagementHref(item.id));
  }
}
