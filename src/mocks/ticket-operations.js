import { addDays, getToday } from "../lib/dates.js";
import {
  askTicketSchema,
  changeTicketSchema,
  closeTicketSchema,
  createTicketSchema,
  ownTicketTextSchema,
  reviewNoticeSchema,
  ticketTextSchema,
  updateTicketSchema,
} from "../lib/schemas.js";
import { getContactBlock } from "../lib/workflow/contact.js";
import {
  getTicketProgress,
  isForCustomer,
  needsNoticeReview,
} from "../lib/workflow/tickets.js";
import { ServiceError } from "../services/errors.js";

const replyChannels = ["phone", "email", "whatsapp"];

/*
 * Questions and requests of the mock server. Staff and customer entries are in
 * one thread, and the customer's answer is built only from the kinds in
 * isForCustomer(). Attached copies go through the same review as every other
 * document. Replies are recorded, never sent.
 */
export function createTicketOperations({
  store,
  parse,
  allow,
  mayDo,
  log,
  getActor,
  checkOwnership,
  checkAssignee,
  staffName,
  summaryOf,
  nextNumber,
  tasks,
  receiveAttachment,
}) {
  const now = () => new Date().toISOString();
  const refuse = (field, message) => {
    throw new ServiceError("validation_failed", {
      fields: { [field]: message },
    });
  };
  const entriesOf = (ticketId) =>
    store.all("ticketEntries").filter((item) => item.ticketId === ticketId);
  const add = (ticket, kind, values) =>
    store.insert("ticketEntries", {
      id: `ent_${store.all("ticketEntries").length + 1}`,
      ticketId: ticket.id,
      kind,
      body: null,
      event: null,
      detail: null,
      ...values,
      at: now(),
      actorId: getActor().actorId,
    });
  const note = (ticket, event, detail = null) =>
    add(ticket, "event", { event, detail });
  const attachmentsOf = (ticket) =>
    store.all("documents").filter((item) => item.ticketId === ticket.id);

  // One open task for each open ticket, with the ticket's owner and date.
  function syncTask(ticket) {
    const open = tasks.findOpen(({ ticketId }) => ticketId === ticket.id);
    if (ticket.status === "closed") {
      if (open) tasks.close(open);
      return;
    }
    const values = {
      engagementId: ticket.engagementId,
      dueOn: ticket.dueOn ?? getToday(),
      assignedTo: ticket.assignedTo,
      priority: ticket.priority,
    };
    if (open)
      store.update("followUps", {
        id: open.id,
        version: open.version,
        ...values,
      });
    else
      tasks.add({
        customerId: ticket.customerId,
        ticketId: ticket.id,
        task: `Answer ${ticket.reference}: ${ticket.subject}`,
        ...values,
      });
  }
  function change({ id, version }, changes) {
    const saved = store.update("tickets", { id, version, ...changes });
    syncTask(saved);
    return saved;
  }
  // For a change: the right, the latest version and an open ticket.
  function edit({ id, version }, permission = "tickets.manage") {
    allow(permission);
    const ticket = store.find("tickets", id);
    if (ticket.version !== version) throw new ServiceError("stale_record");
    if (ticket.status !== "open") throw new ServiceError("conflict");
    return ticket;
  }
  const record = (kind, { customerId, engagementId, reference }) =>
    log(kind, customerId, engagementId, { subject: reference });

  // How an answer reaches the customer, or why it cannot.
  function replyRouteOf({ customerId, channel }) {
    const customer = store.find("customers", customerId);
    if (customer.contactRestricted) return { route: null, block: "restricted" };
    if (customer.accessMode === "registered")
      return { route: "portal", block: null };
    const options = [channel, customer.preferredChannel, ...replyChannels];
    const route = options.find(
      (item) =>
        replyChannels.includes(item) && !getContactBlock(customer, item),
    );
    return route
      ? { route, block: null }
      : { route: null, block: getContactBlock(customer, "phone") };
  }

  const summarize = (ticket) => ({
    ...ticket,
    ownerName: staffName(ticket.assignedTo),
    engagement: summaryOf(ticket.engagementId),
    needsReview: ticket.status === "open" && needsNoticeReview(ticket),
  });
  function present(ticket) {
    const { id, displayName, reference, accessMode } = store.find(
      "customers",
      ticket.customerId,
    );
    const source = store
      .all("activities")
      .find((item) => item.id === ticket.activityId);
    return {
      ...summarize(ticket),
      customer: { id, displayName, reference, accessMode },
      reply: replyRouteOf(ticket),
      source: source
        ? { kind: source.kind, occurredAt: source.occurredAt }
        : null,
      attachments: attachmentsOf(ticket).map((item) => ({
        id: item.id,
        reference: item.reference,
        fileName: item.fileName,
        status: item.status,
      })),
      mayReviewNotice: mayDo("cases.prepare"),
      // The oldest first, as in a conversation.
      entries: entriesOf(ticket.id)
        .toReversed()
        .map(({ actorId, ticketId, ...item }) => ({
          ...item,
          actorName: staffName(actorId),
        })),
    };
  }

  function insert({ body, attach, noticeKind, customerDate, ...values }) {
    const number = nextNumber("tickets");
    const letter = values.kind === "cra_letter";
    const ticket = store.insert("tickets", {
      id: `tic_${number}`,
      reference: `T-${number}`,
      activityId: null,
      ...values,
      status: "open",
      // A letter from the CRA is urgent until its deadline is checked.
      priority: letter ? "urgent" : "normal",
      assignedTo: null,
      dueOn: letter ? getToday() : addDays(getToday(), 2),
      escalatedAt: null,
      disposition: null,
      notice: letter
        ? {
            kind: noticeKind,
            // As the customer read it. Never taken as the deadline.
            customerDate,
            period: null,
            deadline: null,
            reviewedAt: null,
            reviewedBy: null,
          }
        : null,
      createdAt: now(),
      version: 1,
    });
    note(ticket, "opened", values.channel);
    add(ticket, "message", { body });
    if (attach) receiveAttachment(ticket);
    syncTask(ticket);
    record("ticket_opened", ticket);
    return ticket;
  }

  const operations = {
    list: ({ customerId }) => ({
      items: store
        .all("tickets")
        .filter((item) => item.customerId === customerId)
        .map(summarize),
    }),
    get: ({ id }) => present(store.find("tickets", id)),
    // For a caller, a visitor or a message in the inbox.
    create(input) {
      allow("tickets.manage");
      const values = parse(createTicketSchema, input);
      checkOwnership(values);
      if (
        values.activityId &&
        store.find("activities", values.activityId).customerId !==
          values.customerId
      )
        refuse("activityId", "Choose a message of this customer.");
      return present(insert(values));
    },
    update(input) {
      const { id, version, escalated, ...values } = parse(
        updateTicketSchema,
        input,
      );
      const ticket = edit({ id, version });
      const { assignedTo, priority, engagementId } = values;
      checkAssignee(assignedTo);
      checkOwnership({ customerId: ticket.customerId, engagementId });
      if (assignedTo !== ticket.assignedTo)
        note(ticket, "assigned", staffName(assignedTo));
      if (priority !== ticket.priority) note(ticket, "priority", priority);
      if (engagementId !== ticket.engagementId)
        note(
          ticket,
          engagementId ? "linked" : "unlinked",
          summaryOf(engagementId)?.reference,
        );
      if (escalated !== Boolean(ticket.escalatedAt))
        note(ticket, escalated ? "escalated" : "settled");
      return present(
        change(ticket, {
          ...values,
          escalatedAt: escalated ? (ticket.escalatedAt ?? now()) : null,
        }),
      );
    },
    // A qualified person read the notice. The customer's date stays as it was.
    reviewNotice(input) {
      const { noticeKind, period, deadline, id, version } = parse(
        reviewNoticeSchema,
        input,
      );
      const ticket = edit({ id, version }, "cases.prepare");
      if (ticket.kind !== "cra_letter") throw new ServiceError("conflict");
      note(ticket, "deadline", deadline);
      return present(
        change(ticket, {
          dueOn: deadline,
          notice: {
            ...ticket.notice,
            kind: noticeKind,
            period,
            deadline,
            reviewedAt: now(),
            reviewedBy: staffName(getActor().actorId),
          },
        }),
      );
    },
    // The customer reads this. Nothing is sent.
    reply(input) {
      const { body, ...values } = parse(ticketTextSchema, input);
      const ticket = edit(values);
      const { route, block } = replyRouteOf(ticket);
      if (!route)
        throw new ServiceError("contact_blocked", { fields: { body: block } });
      const saved = change(ticket, {});
      add(saved, "reply", { body, detail: route });
      record("ticket_replied", saved);
      return present(saved);
    },
    addNote(input) {
      const { body, ...values } = parse(ticketTextSchema, input);
      const saved = change(edit(values, "notes.create"), {});
      add(saved, "note", { body });
      return present(saved);
    },
    close(input) {
      const { disposition, ...values } = parse(closeTicketSchema, input);
      const ticket = edit(values);
      if (needsNoticeReview(ticket))
        refuse("disposition", "Check the deadline of the notice first.");
      if (disposition === "service_started" && !ticket.engagementId)
        refuse("disposition", "Link the service first.");
      note(ticket, "closed", disposition);
      const saved = change(ticket, { status: "closed", disposition });
      record("ticket_closed", saved);
      return present(saved);
    },
    reopen(input) {
      allow("tickets.manage");
      const { id, version } = parse(changeTicketSchema, input);
      const ticket = store.find("tickets", id);
      if (ticket.version !== version) throw new ServiceError("stale_record");
      if (ticket.status !== "closed") throw new ServiceError("conflict");
      note(ticket, "reopened");
      return present(
        change(ticket, {
          status: "open",
          disposition: null,
          dueOn: ticket.notice?.deadline ?? addDays(getToday(), 2),
        }),
      );
    },
  };

  /* For the customer. Built field by field. */

  const visibleOf = (ticket) =>
    entriesOf(ticket.id).filter(isForCustomer).toReversed();
  function presentOwn(ticket) {
    const last = visibleOf(ticket).at(-1);
    return {
      id: ticket.id,
      reference: ticket.reference,
      kind: ticket.kind,
      subject: ticket.subject,
      progress: getTicketProgress(ticket, last),
      updatedAt: last?.at ?? null,
    };
  }
  const presentOwnFull = (ticket) => ({
    ...presentOwn(ticket),
    // The date that the customer gave, and the one that our team checked.
    customerDate: ticket.notice?.customerDate ?? null,
    deadline: ticket.notice?.reviewedAt ? ticket.notice.deadline : null,
    attachments: attachmentsOf(ticket).map(({ fileName }) => fileName),
    entries: visibleOf(ticket).map(({ id, kind, body, at }) => ({
      id,
      from: kind === "reply" ? "team" : "customer",
      body,
      at,
    })),
  });
  const findOwn = (customerId, id) => {
    const ticket = store
      .all("tickets")
      .find((item) => item.id === id && item.customerId === customerId);
    if (!ticket) throw new ServiceError("not_found");
    return ticket;
  };
  const own = {
    list: (customerId) =>
      store
        .all("tickets")
        .filter((item) => item.customerId === customerId)
        .map(presentOwn),
    get: (customerId, id) => presentOwnFull(findOwn(customerId, id)),
    create(customerId, input) {
      const values = parse(askTicketSchema, input);
      checkOwnership({ customerId, engagementId: values.engagementId });
      return presentOwnFull(
        insert({ ...values, customerId, channel: "website" }),
      );
    },
    reply(customerId, input) {
      const { id, body } = parse(ownTicketTextSchema, input);
      const ticket = findOwn(customerId, id);
      if (ticket.status !== "open") throw new ServiceError("conflict");
      const saved = change(ticket, {});
      add(saved, "message", { body });
      return presentOwnFull(saved);
    },
  };
  return { operations, own };
}
