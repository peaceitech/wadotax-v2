import { getToday } from "../lib/dates.js";
import {
  changeFollowUpSchema,
  createFollowUpSchema,
  listFollowUpsSchema,
  updateFollowUpSchema,
} from "../lib/schemas.js";
import {
  countTasks,
  getTaskPermission,
  getTaskSource,
  isInTaskView,
  isSettledElsewhere,
  sortTasks,
} from "../lib/workflow/tasks.js";
import { ServiceError } from "../services/errors.js";

/*
 * The staff tasks of the mock server. Intake, preparation, documents and
 * appointments add their tasks with `add`, so there is one list and no copy.
 * A reminder is something staff see. Nothing is sent to anyone.
 */
export function createTaskOperations({
  store,
  parse,
  paginate,
  includes,
  allow,
  mayDo,
  log,
  getUserId,
  checkOwnership,
  checkAssignee,
  describe,
}) {
  const refuse = (field, message) => {
    throw new ServiceError("validation_failed", {
      fields: { [field]: message },
    });
  };
  const now = () => new Date().toISOString();
  const ownsDetails = (source) => ["appointment", "ticket"].includes(source);
  const record = (kind, { customerId, engagementId, task }) =>
    log(kind, customerId, engagementId, { subject: task });

  const add = (values) =>
    store.insert("followUps", {
      id: `fol_${store.all("followUps").length + 1}`,
      priority: "normal",
      remind: true,
      ...values,
      status: "open",
      completedAt: null,
      version: 1,
    });
  const close = (task, status = "done") =>
    store.update("followUps", {
      id: task.id,
      version: task.version,
      status,
      completedAt: now(),
    });
  const findOpen = (matches) =>
    store
      .all("followUps")
      .find((task) => task.status === "open" && matches(task));

  /*
   * One open task for the files of one checklist item, however many arrive.
   * It ends when nothing is left to review. `assignedTo` is the person who
   * would review them, or null for the team.
   */
  const isReviewOf = (engagementId, requirementKey) => (task) =>
    task.engagementId === engagementId &&
    task.requirementKey === requirementKey;
  function syncReview({ engagement, requirementKey, label, waiting, owner }) {
    const open = findOpen(isReviewOf(engagement.id, requirementKey));
    if (waiting && !open)
      add({
        customerId: engagement.customerId,
        engagementId: engagement.id,
        task: `Review: ${label}`,
        requirementKey,
        dueOn: getToday(),
        assignedTo: owner,
      });
    if (!waiting && open) close(open);
  }

  // One open request for a call per customer, however often they ask.
  const findCallback = (customerId) =>
    findOpen((task) => task.customerId === customerId && task.callbackTopic);

  // Whether the reason for a finished task still stands.
  function isStillNeeded(task) {
    const { engagementId, checkKey, appointmentId } = task;
    switch (getTaskSource(task)) {
      case "manual":
        return true;
      case "preparation":
        return (
          store
            .all("preparations")
            .find((item) => item.engagementId === engagementId)?.checks[
            checkKey
          ]?.followUpId === task.id
        );
      case "appointment":
        return store.find("appointments", appointmentId).status === "booked";
      case "callback":
        return !findCallback(task.customerId);
      // An answer is checked again by correcting the intake, a document by
      // returning it to review, and a question by opening it again.
      default:
        return false;
    }
  }

  function present(task) {
    const { followUpId, ...values } = describe(task);
    return {
      ...values,
      source: getTaskSource(task),
      mayComplete:
        task.status === "open" &&
        !isSettledElsewhere(task) &&
        mayDo("follow_ups.manage") &&
        mayDo(getTaskPermission(task)),
      mayReopen:
        task.status === "done" &&
        mayDo("follow_ups.manage") &&
        mayDo(getTaskPermission(task)) &&
        isStillNeeded(task),
      // An appointment or a question sets the details of its own task.
      mayEdit:
        task.status === "open" &&
        mayDo("follow_ups.manage") &&
        !ownsDetails(getTaskSource(task)),
    };
  }

  const operations = {
    list(input) {
      const { view, search, customerId, engagementId, ownerId, ...page } =
        parse(listFollowUpsSchema, input);
      const today = getToday();
      const tasks = store
        .all("followUps")
        .filter(
          (task) =>
            (!customerId || task.customerId === customerId) &&
            (!engagementId || task.engagementId === engagementId) &&
            (!ownerId || task.assignedTo === ownerId),
        )
        .filter((task) => {
          const { customer, engagement } = describe(task);
          return includes(
            [
              task.task,
              customer.displayName,
              customer.reference,
              engagement?.reference,
            ],
            search,
          );
        });
      const result = paginate(
        sortTasks(
          tasks.filter((task) => isInTaskView(view, task, today)),
          view,
        ),
        page,
      );
      return {
        ...result,
        items: result.items.map(present),
        viewCounts: countTasks(tasks, today),
      };
    },
    create(input) {
      allow("follow_ups.manage");
      const { assignedTo = getUserId(), ...values } = parse(
        createFollowUpSchema,
        input,
      );
      checkOwnership(values);
      checkAssignee(assignedTo);
      if (values.dueOn < getToday())
        refuse("dueOn", "Choose today or a later date.");
      const task = add({ ...values, assignedTo });
      record("follow_up_scheduled", task);
      return present(task);
    },
    update(input) {
      allow("follow_ups.manage");
      const changes = parse(updateFollowUpSchema, input);
      const task = store.find("followUps", changes.id);
      const source = getTaskSource(task);
      if (task.status !== "open" || ownsDetails(source))
        throw new ServiceError("conflict");
      const changed = (key) => key in changes && changes[key] !== task[key];
      if (changed("task") && source !== "manual")
        refuse("task", "This task is named after the work it belongs to.");
      if (changed("dueOn") && changes.dueOn < getToday())
        refuse("dueOn", "Choose today or a later date.");
      if (changed("assignedTo")) checkAssignee(changes.assignedTo);
      const saved = store.update("followUps", changes);
      record("follow_up_updated", saved);
      return present(saved);
    },
    complete(input) {
      allow("follow_ups.manage");
      const { id, version } = parse(changeFollowUpSchema, {
        id: input.id,
        version: input.version,
      });
      const task = store.find("followUps", id);
      allow(getTaskPermission(task));
      if (isSettledElsewhere(task) || task.status === "cancelled")
        throw new ServiceError("conflict");
      const saved = store.update("followUps", {
        id,
        version,
        status: "done",
        completedAt: now(),
      });
      record("follow_up_completed", saved);
      return present(saved);
    },
    reopen(input) {
      allow("follow_ups.manage");
      const { id, version } = parse(changeFollowUpSchema, input);
      const task = store.find("followUps", id);
      allow(getTaskPermission(task));
      if (task.status !== "done" || !isStillNeeded(task))
        throw new ServiceError("conflict");
      const saved = store.update("followUps", {
        id,
        version,
        status: "open",
        completedAt: null,
      });
      record("follow_up_reopened", saved);
      return present(saved);
    },
  };

  const summarize = () => {
    const { open, reminders } = countTasks(store.all("followUps"), getToday());
    return { open, reminders };
  };
  return {
    operations,
    add,
    close,
    findOpen,
    findCallback,
    syncReview,
    summarize,
  };
}
