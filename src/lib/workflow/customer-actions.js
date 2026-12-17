/*
 * What a customer still has to do, and what they finished. One rule for the
 * portal and for Customer 360, worked out from the records every time, so
 * there is no second list to keep up to date.
 *
 * `services` and `appointments` are the customer's own answers, as built in
 * the mock server. Work that waits for the team is never an action.
 */
const order = [
  "intake",
  "upload",
  "signature",
  "approval",
  "reply",
  "appointment",
];
const waiting = { needs_approval: "approval", needs_reply: "reply" };

function getServiceActions(service) {
  const { id, dueOn, urgent, intakeOpen, intakeStarted, documents } = service;
  const about = { serviceId: id, dueOn, urgent };
  const actions = [
    {
      id: `intake:${id}`,
      kind: "intake",
      done: !intakeOpen,
      started: intakeStarted,
      ...about,
    },
    ...documents
      .filter(({ status }) => status !== "not_needed")
      .map((document) => ({
        id: `upload:${id}:${document.key}`,
        kind: "upload",
        done: document.status !== "missing",
        document,
        ...about,
      })),
  ];
  const kind = waiting[service.progress.status];
  // A request to sign says the same, with the document.
  if (kind && !(kind === "approval" && service.signing))
    actions.push({ id: `${kind}:${id}`, kind, done: false, ...about });
  return actions;
}

// Urgent work first, then the earliest date, then the usual order of work.
export function getCustomerActions({
  services,
  appointments,
  signatures = [],
}) {
  return [
    ...signatures.map((signature) => ({
      id: `signature:${signature.id}`,
      kind: "signature",
      done: signature.state !== "pending",
      serviceId: signature.serviceId,
      signature,
      dueOn: signature.dueOn,
      urgent: false,
    })),
    ...services.flatMap(getServiceActions),
    ...appointments.map((appointment) => ({
      id: `appointment:${appointment.id}`,
      kind: "appointment",
      done: appointment.confirmed,
      serviceId: appointment.serviceId,
      appointment,
      dueOn: appointment.date,
      urgent: false,
    })),
  ]
    .toSorted(
      (a, b) =>
        a.done - b.done ||
        b.urgent - a.urgent ||
        a.dueOn.localeCompare(b.dueOn) ||
        order.indexOf(a.kind) - order.indexOf(b.kind),
    )
    .map(({ urgent, ...action }) => action);
}

/*
 * The status of one document in the customer's words: "missing", "paper",
 * "received", "verified" or "not_needed". Paper and files wait for the team,
 * so neither asks the customer for anything.
 */
export function getCustomerDocumentStatus({ status, documents }) {
  if (status === "accepted") return "verified";
  if (status !== "received") return status;
  return documents.some((item) => item.status === "to_review")
    ? "received"
    : "paper";
}
