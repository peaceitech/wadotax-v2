import { engagementStatuses, serviceTypes } from "../constants.js";
import { getDueWindow } from "../dates.js";

/*
 * The one definition of every list of open work. The dashboard counts and the
 * filtered lists both use it, so a number always matches the list it opens.
 * The server needs the same rules; see docs/API-CONTRACT.md.
 *
 * `context` is { today, userId }.
 */
const due = (item, { today }) => getDueWindow(item.dueOn, today);

const rules = {
  all: () => true,
  active: (item) => item.status !== "inquiry",
  inquiries: (item) => item.status === "inquiry",
  review: (item) => item.status === "review",
  urgent: (item) => item.priority === "urgent",
  my_tasks: (item, { userId }) => item.assignedTo === userId,
  due_today: (item, context) => due(item, context) === "today",
  overdue: (item, context) => due(item, context) === "overdue",
  follow_ups: (item) =>
    ["follow_up", "missing_documents", "awaiting_reply"].includes(item.status),
  alerts: (item, context) => rules.urgent(item) || rules.overdue(item, context),
};

export const isInView = (view, item, context) => rules[view](item, context);

export const countView = (view, items, context) =>
  items.filter((item) => isInView(view, item, context)).length;

const NO_DATE = "9999-12-31";
const compareDue = (a, b) =>
  (a.dueOn ?? NO_DATE).localeCompare(b.dueOn ?? NO_DATE);

// Urgent first, then the earliest deadline. Equal items keep their order.
export const byPriority = (a, b) =>
  (b.priority === "urgent") - (a.priority === "urgent") || compareDue(a, b);

const position = (list, value) => list.indexOf(value);
const comparisons = {
  customer: (a, b) =>
    a.customer.displayName.localeCompare(b.customer.displayName),
  service: (a, b) =>
    position(serviceTypes, a.service) - position(serviceTypes, b.service),
  status: (a, b) =>
    position(engagementStatuses, a.status) -
    position(engagementStatuses, b.status),
  // Unassigned work comes last, where it is easy to find.
  owner: (a, b) =>
    (a.owner?.displayName ?? "\uffff").localeCompare(
      b.owner?.displayName ?? "\uffff",
    ),
  due: compareDue,
};

export function sortWork(items, { sort, direction = "asc" } = {}) {
  const sign = direction === "desc" ? -1 : 1;
  return [...items].sort(
    (a, b) => (sort ? sign * comparisons[sort](a, b) : 0) || byPriority(a, b),
  );
}

// A code for nextActionLabels and nextActionHelp.
export const getNextAction = ({ service, priority, status }) =>
  service === "cra_letter" && priority === "urgent" ? "review_notice" : status;
