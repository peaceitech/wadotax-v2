import { taskViews } from "../constants.js";

/*
 * Staff tasks. There is one list for the whole team, the follow-ups, and work
 * elsewhere adds to it instead of keeping its own:
 *   questionKey     an intake answer to check
 *   checkKey        a flag of the preparation
 *   requirementKey  received files to review
 *   appointmentId   preparing for a visit or call
 *   callbackTopic   a customer asked for a call
 *   signatureId     a request to sign that needs someone
 *   ticketId        a question or request
 * At most one task is open for each of them.
 */
export const getTaskSource = (task) =>
  task.questionKey
    ? "intake"
    : task.checkKey
      ? "preparation"
      : task.requirementKey
        ? "document"
        : task.appointmentId
          ? "appointment"
          : task.callbackTopic
            ? "callback"
            : task.signatureId
              ? "signature"
              : task.ticketId
                ? "ticket"
                : "manual";

// Deciding about an answer or a check is a decision about the case.
export const getTaskPermission = (task) =>
  ["intake", "preparation"].includes(getTaskSource(task))
    ? "engagements.update"
    : "follow_ups.manage";

// Ends when the files are reviewed, the signature is settled or the question
// is closed, never by ticking it off.
export const isSettledElsewhere = (task) =>
  ["document", "signature", "ticket"].includes(getTaskSource(task));

const isOpen = ({ status }) => status === "open";
const views = {
  open: isOpen,
  today: (task, today) => isOpen(task) && task.dueOn === today,
  overdue: (task, today) => isOpen(task) && task.dueOn < today,
  done: ({ status }) => status === "done",
  // For staff only, on or after the due date. Customers are never contacted.
  reminders: (task, today) =>
    isOpen(task) && task.remind && task.dueOn <= today,
};
export const isInTaskView = (view, task, today) => views[view](task, today);

export const countTasks = (tasks, today) =>
  Object.fromEntries(
    taskViews.map((view) => [
      view,
      tasks.filter((task) => isInTaskView(view, task, today)).length,
    ]),
  );

// The earliest date first, and then urgent ones. Done: the latest first.
export const sortTasks = (tasks, view) =>
  tasks.toSorted((a, b) =>
    view === "done"
      ? b.completedAt.localeCompare(a.completedAt)
      : a.dueOn.localeCompare(b.dueOn) ||
        (b.priority === "urgent") - (a.priority === "urgent"),
  );
