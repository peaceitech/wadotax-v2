import { formatDate, getLocalTime, getToday, toInstant } from "../lib/dates.js";
import { appointmentKindLabels } from "../lib/labels.js";
import {
  appointmentDaySchema,
  bookAppointmentSchema,
  changeAppointmentSchema,
  listAppointmentsSchema,
  moveAppointmentSchema,
} from "../lib/schemas.js";
import {
  APPOINTMENT_MINUTES,
  appointmentTimes,
  getPreparationTask,
  isWorkday,
} from "../lib/workflow/appointments.js";
import { ServiceError } from "../services/errors.js";

/*
 * The appointments of the mock server. No calendar is connected and nobody is
 * notified. An appointment and its preparation task are two records, linked
 * by the appointment's ID: moving or cancelling one updates the other.
 */
export function createAppointmentOperations({
  store,
  parse,
  paginate,
  allow,
  log,
  getActorId,
  checkOwnership,
  checkAssignee,
  checkContact,
  checkOpen,
  tasks,
  staffName,
  summaryOf,
}) {
  const now = () => new Date().toISOString();

  function present(appointment) {
    const { history, ...values } = appointment;
    const { id, displayName, reference, accessMode } = store.find(
      "customers",
      appointment.customerId,
    );
    const start = new Date(appointment.startsAt);
    const date = getToday(start);
    return {
      ...values,
      date,
      time: getLocalTime(start),
      minutes: APPOINTMENT_MINUTES,
      ownerName: staffName(appointment.assignedTo),
      customer: { id, displayName, reference, accessMode },
      engagement: summaryOf(appointment.engagementId),
      // Nobody can complete a visit before its day.
      mayComplete: appointment.status === "booked" && date <= getToday(),
      history: history.map(({ actorId, ...entry }) => ({
        ...entry,
        actorName: staffName(actorId),
      })),
    };
  }
  const describe = ({ kind, startsAt }) => {
    const start = new Date(startsAt);
    return `${appointmentKindLabels[kind]} · ${formatDate(getToday(start))}, ${getLocalTime(start)}`;
  };
  const event = (name, detail = null) => ({
    event: name,
    detail,
    at: now(),
    actorId: getActorId(),
  });
  const record = (kind, { customerId, engagementId }, subject) =>
    log(kind, customerId, engagementId, { subject });

  // Who is booked at a moment: the staff member or the customer.
  function findClash({ startsAt, assignedTo, customerId, exceptId }) {
    const others = store
      .all("appointments")
      .filter(
        (item) =>
          item.status === "booked" &&
          item.id !== exceptId &&
          item.startsAt === startsAt,
      );
    if (others.some((item) => item.assignedTo === assignedTo))
      return "staff_busy";
    if (customerId && others.some((item) => item.customerId === customerId))
      return "customer_busy";
    return null;
  }

  // Everything that a new time has to satisfy, checked when it is saved.
  function checkSlot({ customer, date, time, kind, assignedTo, exceptId }) {
    checkAssignee(assignedTo);
    // A call is contact, so it needs the same permission as any other call.
    if (kind === "phone") checkContact(customer, "phone");
    const startsAt = toInstant(date, time);
    if (startsAt <= now())
      throw new ServiceError("validation_failed", {
        fields: { time: "Choose a time in the future." },
      });
    const clash = findClash({
      startsAt,
      assignedTo,
      customerId: customer.id,
      exceptId,
    });
    if (clash)
      throw new ServiceError("conflict", {
        fields: {
          time:
            clash === "staff_busy"
              ? "This staff member is already booked then. Choose another time."
              : "This customer already has an appointment then. Choose another time.",
        },
      });
    return startsAt;
  }

  const findTask = ({ id }) =>
    store.all("followUps").find((item) => item.appointmentId === id);

  // Creates the preparation task, or brings the same one up to date.
  function syncTask(appointment) {
    const start = new Date(appointment.startsAt);
    const values = {
      task: getPreparationTask({
        kind: appointment.kind,
        time: getLocalTime(start),
      }),
      dueOn: getToday(start),
      assignedTo: appointment.assignedTo,
    };
    const task = findTask(appointment);
    if (!task) {
      const { customerId, engagementId } = appointment;
      tasks.add({
        customerId,
        engagementId,
        appointmentId: appointment.id,
        ...values,
      });
      return;
    }
    // A new time or person means preparing again.
    if (Object.entries(values).some(([key, value]) => task[key] !== value))
      store.update("followUps", {
        id: task.id,
        version: task.version,
        ...values,
        status: "open",
        completedAt: null,
      });
  }
  function endTask(appointment, status) {
    const task = findTask(appointment);
    if (task?.status === "open") tasks.close(task, status);
  }

  function openBooking({ id, version }) {
    allow("appointments.manage");
    const appointment = store.find("appointments", id);
    if (appointment.version !== version) throw new ServiceError("stale_record");
    if (appointment.status !== "booked") throw new ServiceError("conflict");
    return appointment;
  }
  function change(appointment, name, changes, detail) {
    const saved = store.update("appointments", {
      id: appointment.id,
      version: appointment.version,
      ...changes,
      history: [...appointment.history, event(name, detail)],
    });
    record(`appointment_${name}`, saved, describe(saved));
    return saved;
  }

  // The customer will come. Asking again changes nothing.
  function confirm(appointment) {
    if (appointment.status !== "booked" || appointment.startsAt <= now())
      throw new ServiceError("conflict");
    return appointment.confirmedAt
      ? appointment
      : change(appointment, "confirmed", { confirmedAt: now() });
  }

  const operations = {
    list(input) {
      const { from, to, customerId, engagementId, view, ...page } = parse(
        listAppointmentsSchema,
        input,
      );
      const items = store
        .all("appointments")
        .filter(
          (item) =>
            (view === "booked") === (item.status === "booked") &&
            (!customerId || item.customerId === customerId) &&
            (!engagementId || item.engagementId === engagementId),
        )
        .map(present)
        .filter(({ date }) => (!from || date >= from) && (!to || date <= to))
        .toSorted((a, b) =>
          view === "booked"
            ? a.startsAt.localeCompare(b.startsAt)
            : b.startsAt.localeCompare(a.startsAt),
        );
      return paginate(items, page);
    },
    get: ({ id }) => present(store.find("appointments", id)),
    // Every time of one day, and why some cannot be chosen. A time that is
    // free here can still be taken before it is saved.
    getDay(input) {
      const { date, ...values } = parse(appointmentDaySchema, input);
      return {
        date,
        closed: !isWorkday(date),
        times: appointmentTimes.map((time) => {
          const startsAt = toInstant(date, time);
          return {
            time,
            reason:
              startsAt <= now() ? "past" : findClash({ startsAt, ...values }),
          };
        }),
      };
    },
    create(input) {
      allow("appointments.manage");
      const { date, time, ...values } = parse(bookAppointmentSchema, input);
      const customer = checkOwnership(values);
      if (values.engagementId)
        checkOpen(store.find("engagements", values.engagementId));
      const startsAt = checkSlot({ customer, date, time, ...values });
      const appointment = store.insert("appointments", {
        id: `apt_${store.all("appointments").length + 1}`,
        ...values,
        startsAt,
        status: "booked",
        confirmedAt: null,
        history: [event("booked")],
        version: 1,
      });
      syncTask(appointment);
      record("appointment_booked", appointment, describe(appointment));
      return present(appointment);
    },
    move(input) {
      const { id, version, date, time, kind, assignedTo } = parse(
        moveAppointmentSchema,
        input,
      );
      const appointment = openBooking({ id, version });
      if (
        appointment.startsAt === toInstant(date, time) &&
        appointment.kind === kind &&
        appointment.assignedTo === assignedTo
      )
        return present(appointment);
      const startsAt = checkSlot({
        customer: store.find("customers", appointment.customerId),
        date,
        time,
        kind,
        assignedTo,
        exceptId: id,
      });
      const before = describe(appointment);
      const saved = change(
        appointment,
        "moved",
        {
          startsAt,
          kind,
          assignedTo,
          // The customer agreed to the earlier time, not to this one.
          ...((appointment.startsAt !== startsAt ||
            appointment.kind !== kind) && { confirmedAt: null }),
        },
        before,
      );
      syncTask(saved);
      return present(saved);
    },
    complete(input) {
      const appointment = openBooking(parse(changeAppointmentSchema, input));
      if (!present(appointment).mayComplete) throw new ServiceError("conflict");
      const saved = change(appointment, "completed", { status: "completed" });
      endTask(saved, "done");
      return present(saved);
    },
    // Records what the customer said, for someone who called or came in.
    confirm: (input) =>
      present(confirm(openBooking(parse(changeAppointmentSchema, input)))),
    // Ends the reminder and the preparation that belong to it. Other tasks
    // and the history stay.
    cancel(input) {
      const appointment = openBooking(parse(changeAppointmentSchema, input));
      const saved = change(appointment, "cancelled", { status: "cancelled" });
      endTask(saved, "cancelled");
      return present(saved);
    },
  };

  const summarize = () => {
    const today = getToday();
    return {
      today: store
        .all("appointments")
        .filter(
          ({ status, startsAt }) =>
            status === "booked" && getToday(new Date(startsAt)) === today,
        ).length,
    };
  };
  return { operations, summarize, confirm };
}
