import { getLocalTime, getToday } from "../lib/dates.js";
import { callbackTopicLabels } from "../lib/labels.js";
import {
  askSignatureSchema,
  confirmOwnAppointmentSchema,
  createGuestLinkSchema,
  customerUploadSchema,
  declineSignatureSchema,
  guestUploadSchema,
  requestCallbackSchema,
  revokeGuestLinkSchema,
} from "../lib/schemas.js";
import {
  getCustomerProgress,
  getGuestLinkState,
} from "../lib/workflow/customer-access.js";
import { toWorkday } from "../lib/workflow/appointments.js";
import {
  getContactBlock,
  maskEmail,
  maskPhone,
} from "../lib/workflow/contact.js";
import {
  getCustomerActions,
  getCustomerDocumentStatus,
} from "../lib/workflow/customer-actions.js";
import { getFilingStatus } from "../lib/workflow/preparation.js";
import { ServiceError } from "../services/errors.js";

const DAY = 86_400_000;
const COMPLETED_SHOWN = 3;

/*
 * What guests and registered customers may reach, and the guest links that
 * staff manage. A customer's answer is built here field by field, never by
 * passing on a staff record.
 *
 * `grant` is the open session: { kind: "guest", linkId } or
 * { kind: "portal", customerId }, or { kind: "signer", signatureId } for an
 * invitation to read and sign one document. Every call checks it again, so a link that
 * was revoked a moment ago stops working. A real server binds it to a signed
 * session. Nothing here may be chosen by the browser.
 */
export function createCustomerAccess({
  store,
  parse,
  allow,
  log,
  getUserId,
  staffName,
  checkOpen,
  checkAuthority,
  requirementsOf,
  presentEngagement,
  organizationOf,
  listIssuedInvoices,
  runAsCustomer,
  tasks,
  confirmAppointment,
  createToken,
  signer,
  latestSignature,
  copies,
  tickets,
  asCustomer,
  handlers,
}) {
  let grant = null;

  /* Guest links, for staff */

  const itemOf = ({ engagementId, requirementKey }) =>
    requirementKey
      ? requirementsOf(store.find("engagements", engagementId)).find(
          ({ key }) => key === requirementKey,
        )
      : null;
  const presentLink = (link) => {
    const { token, createdBy, ...values } = link;
    return {
      ...values,
      state: getGuestLinkState(link),
      requirementLabel: itemOf(link)?.label ?? null,
      createdByName: staffName(createdBy),
    };
  };

  const guestLinks = {
    list: ({ engagementId }) => ({
      items: store
        .all("guestLinks")
        .filter((item) => item.engagementId === engagementId)
        .map(presentLink),
    }),
    // Makes a link to hand over. Sending it is a separate step.
    create(input) {
      allow("guest_links.manage");
      const { days, ...values } = parse(createGuestLinkSchema, input);
      const engagement = store.find("engagements", values.engagementId);
      checkOpen(engagement);
      checkAuthority(engagement);
      if (store.find("customers", engagement.customerId).contactRestricted)
        throw new ServiceError("contact_blocked", {
          fields: { scope: "restricted" },
        });
      if (values.scope === "upload" && itemOf(values)?.status !== "missing")
        throw new ServiceError("validation_failed", {
          fields: { requirementKey: "Choose a document that is missing." },
        });
      const token = createToken();
      const link = store.insert("guestLinks", {
        id: `gst_${store.all("guestLinks").length + 1}`,
        ...values,
        token,
        createdBy: getUserId(),
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + days * DAY).toISOString(),
        usedAt: null,
        revokedAt: null,
        version: 1,
      });
      log("guest_link_created", engagement.customerId, engagement.id, {
        subject: itemOf(link)?.label ?? null,
      });
      return { ...presentLink(link), token };
    },
    revoke(input) {
      allow("guest_links.manage");
      const { id, version } = parse(revokeGuestLinkSchema, input);
      if (store.find("guestLinks", id).revokedAt)
        throw new ServiceError("conflict");
      const link = store.update("guestLinks", {
        id,
        version,
        revokedAt: new Date().toISOString(),
      });
      const { customerId } = store.find("engagements", link.engagementId);
      log("guest_link_revoked", customerId, link.engagementId, {
        subject: itemOf(link)?.label ?? null,
      });
      return presentLink(link);
    },
  };

  /* Guests */

  // The same answer for an unknown, expired or revoked link. A used one still
  // says that it was used, and takes nothing more.
  function openGuestLink(scope) {
    if (grant?.kind !== "guest") throw new ServiceError("guest_link_expired");
    const link = store.all("guestLinks").find(({ id }) => id === grant.linkId);
    if (!link || !["active", "used"].includes(getGuestLinkState(link)))
      throw new ServiceError("guest_link_expired");
    if (scope && link.scope !== scope) throw new ServiceError("forbidden");
    const engagement = store.find("engagements", link.engagementId);
    checkAuthority(engagement);
    if (link.scope === "upload" && engagement.closedAt)
      throw new ServiceError("guest_link_expired");
    return { link, engagement };
  }
  const describeService = (engagement) => ({
    service: engagement.service,
    taxYear: engagement.taxYear,
    periodStart: engagement.periodStart,
    periodEnd: engagement.periodEnd,
  });
  // For a guest: "missing", "received" or "not_needed". How staff judged it
  // stays inside.
  const describeItem = ({ key, label, status, replacementReason }) => ({
    key,
    label,
    status: status === "accepted" ? "received" : status,
    replacementReason,
  });

  // A link says what it is for, and nothing about whose work it is.
  function presentGuest({ link, engagement }) {
    if (link.scope === "status")
      return {
        scope: "status",
        ...describeService(engagement),
        progress: getCustomerProgress(presentEngagement(engagement)),
      };
    const item = itemOf(link);
    return {
      scope: "upload",
      used: Boolean(link.usedAt),
      ...describeService(engagement),
      item: item
        ? describeItem(item)
        : { key: null, label: null, status: "not_needed" },
    };
  }

  // Adds one file through the same checks as every other arrival.
  const upload = (source, { engagementId, requirementKey, sample }) =>
    runAsCustomer({ engagementId, scope: "upload", source }, () =>
      handlers.documents.upload({ engagementId, requirementKey, sample }),
    );

  /* The portal */

  function openPortal() {
    if (grant?.kind !== "portal") throw new ServiceError("unauthenticated");
    const customer = store.find("customers", grant.customerId);
    if (customer.accessMode !== "registered")
      throw new ServiceError("forbidden");
    return customer;
  }
  const isAllowed = (engagement) => {
    try {
      checkAuthority(engagement);
      return true;
    } catch {
      return false;
    }
  };
  // Only the customer's own work. Another ID looks like one that is unknown.
  function openOwn(engagementId) {
    const customer = openPortal();
    const engagement = store
      .all("engagements")
      .find(
        (item) => item.id === engagementId && item.customerId === customer.id,
      );
    if (!engagement || !isAllowed(engagement))
      throw new ServiceError("not_found");
    return engagement;
  }

  function presentService(engagement) {
    const item = presentEngagement(engagement);
    const { state, signerId } = latestSignature(engagement.id) ?? {};
    const progress = getCustomerProgress(item, state);
    const documents = engagement.closedAt
      ? []
      : requirementsOf(engagement).filter(({ suggested }) => suggested);
    return {
      id: engagement.id,
      reference: engagement.reference,
      ...describeService(engagement),
      organization:
        organizationOf(engagement.organizationId)?.displayName ?? null,
      progress,
      // Their own request to sign takes the place of the general action.
      signing: state === "pending" && signerId === engagement.customerId,
      intakeOpen: !engagement.closedAt && item.intake.state !== "submitted",
      intakeStarted: item.intake.state === "draft",
      // Nothing records a filing yet. null: this service files nothing.
      filed:
        getFilingStatus(engagement, item.preparation?.state) ===
        "not_applicable"
          ? null
          : false,
      // The date of the next action, and not the legal deadline.
      dueOn: engagement.dueOn,
      documents: documents.map((item) => ({
        ...describeItem(item),
        status: getCustomerDocumentStatus(item),
        receivedOn: item.documents.length
          ? getToday(
              new Date(
                item.documents
                  .map(({ receivedAt }) => receivedAt)
                  .toSorted()
                  .at(-1),
              ),
            )
          : null,
      })),
    };
  }
  // The customer's open work and coming visits, for them and for staff who
  // help them.
  function describeCustomer(customerId) {
    const own = store
      .all("engagements")
      .filter((item) => item.customerId === customerId && isAllowed(item));
    const open = own.filter(({ closedAt }) => !closedAt);
    const services = open.map(presentService);
    const appointments = store
      .all("appointments")
      .filter(
        (item) =>
          item.customerId === customerId &&
          item.status === "booked" &&
          getToday(new Date(item.startsAt)) >= getToday() &&
          // A visit about work that may not be discussed stays out.
          (!item.engagementId ||
            own.some(({ id }) => id === item.engagementId)),
      )
      .toSorted((a, b) => a.startsAt.localeCompare(b.startsAt))
      .map(({ id, startsAt, kind, engagementId, confirmedAt }) => ({
        id,
        startsAt,
        date: getToday(new Date(startsAt)),
        time: getLocalTime(new Date(startsAt)),
        kind,
        serviceId: engagementId,
        confirmed: Boolean(confirmedAt),
      }));
    const actions = getCustomerActions({
      services: services.map((item, index) => ({
        ...item,
        urgent: open[index].priority === "urgent",
      })),
      // A visit that has begun needs no answer any more.
      appointments: appointments.filter(
        ({ startsAt }) => startsAt > new Date().toISOString(),
      ),
      signatures: signer.listFor(customerId),
    });
    return { own, services, appointments, actions };
  }
  const asOwner = (engagementId, run) => {
    openOwn(engagementId);
    return runAsCustomer(
      { engagementId, scope: "intake", source: "portal" },
      run,
    );
  };

  /*
   * The document that this person may sign: the one of their invitation, or
   * one of their own in the portal. An invitation never opens anything else.
   * A document that was replaced, voided or expired looks unknown.
   */
  function openSignature(id) {
    if (grant?.kind === "signer") {
      const request = signer.find(grant.signatureId);
      if (!request || !signer.isUsable(request))
        throw new ServiceError("guest_link_expired");
      return request;
    }
    const person = openPortal();
    const request = signer.find(id);
    if (
      request?.signerId !== person.id ||
      request.method === "email" ||
      !signer.isUsable(request)
    )
      throw new ServiceError("not_found");
    return request;
  }

  const customer = {
    access: {
      // Exchanges the secret of a link for a session with one purpose.
      openLink({ token }) {
        grant = null;
        const link =
          typeof token === "string" &&
          store.all("guestLinks").find((item) => item.token === token);
        if (!link) throw new ServiceError("guest_link_expired");
        grant = { kind: "guest", linkId: link.id };
        return presentGuest(openGuestLink());
      },
      getLink: () => presentGuest(openGuestLink()),
      // Exchanges the secret of an invitation for reading one document.
      openInvitation({ token }) {
        grant = null;
        const request = typeof token === "string" && signer.findByToken(token);
        if (!request) throw new ServiceError("guest_link_expired");
        grant = { kind: "signer", signatureId: request.id };
        return signer.present(openSignature());
      },
      getSignature: ({ id }) => signer.present(openSignature(id)),
      // The person signs themselves. Staff check the evidence afterwards.
      sign: (input) =>
        asCustomer(() => signer.sign(openSignature(input.id), input)),
      declineSignature(input) {
        const { id } = parse(declineSignatureSchema, input);
        return asCustomer(() => signer.decline(openSignature(id)));
      },
      askAboutSignature(input) {
        const { id } = parse(askSignatureSchema, input);
        return asCustomer(() => signer.ask(openSignature(id), input));
      },
      // The link decides the case and the item. The guest only adds a file.
      uploadToLink(input) {
        const { link } = openGuestLink("upload");
        const { sample } = parse(guestUploadSchema, input);
        // One link takes one file. A new copy needs a new link.
        if (link.usedAt) throw new ServiceError("conflict");
        const result = upload("guest", { ...link, sample });
        if (result.accepted)
          store.update("guestLinks", {
            id: link.id,
            version: link.version,
            usedAt: new Date().toISOString(),
          });
        return result;
      },
      getHome() {
        const person = openPortal();
        const { own, services, appointments, actions } = describeCustomer(
          person.id,
        );
        const callback = tasks.findCallback(person.id);
        return {
          customer: {
            displayName: person.displayName,
            type: person.type,
            reference: person.reference,
            preferredLanguage: person.preferredLanguage,
            phoneHint: maskPhone(person.phone),
            emailHint: maskEmail(person.email),
          },
          // Open ones first, the most urgent at the top.
          actions,
          services,
          completed: own
            .filter(({ closedAt }) => closedAt)
            .toSorted((a, b) => b.closedAt.localeCompare(a.closedAt))
            .slice(0, COMPLETED_SHOWN)
            .map((item) => ({
              id: item.id,
              reference: item.reference,
              ...describeService(item),
              completedAt: item.closedAt,
            })),
          appointments,
          invoices: listIssuedInvoices(own.map(({ id }) => id)),
          // Only copies that staff released to this person.
          downloads: copies.listFor(person.id),
          tickets: tickets.list(person.id),
          callback: {
            // Why a call is not possible stays with the team.
            available: !getContactBlock(person, "phone"),
            pending: callback ? { topic: callback.callbackTopic } : null,
          },
        };
      },
      // A sample stands in for the file. Every opening is checked again.
      openFile: ({ id }) => asCustomer(() => copies.open(openPortal().id, id)),
      getTicket: ({ id }) => tickets.get(openPortal().id, id),
      createTicket(input) {
        const person = openPortal();
        if (input.engagementId) openOwn(input.engagementId);
        return asCustomer(() => tickets.create(person.id, input));
      },
      replyToTicket(input) {
        const person = openPortal();
        return asCustomer(() => tickets.reply(person.id, input));
      },
      // Only an own, coming visit. Moving or cancelling it is done by staff.
      confirmAppointment(input) {
        const person = openPortal();
        const { id } = parse(confirmOwnAppointmentSchema, input);
        const appointment = store
          .all("appointments")
          .find((item) => item.id === id && item.customerId === person.id);
        if (!appointment) throw new ServiceError("not_found");
        const { engagementId } = appointment;
        if (engagementId) openOwn(engagementId);
        runAsCustomer({ engagementId, scope: "appointment" }, () =>
          confirmAppointment(appointment),
        );
        return { confirmed: true };
      },
      // Adds one task for the team. Nothing is sent, and nobody is called.
      requestCallback(input) {
        const person = openPortal();
        const { topic } = parse(requestCallbackSchema, input);
        if (getContactBlock(person, "phone"))
          throw new ServiceError("contact_blocked");
        const pending = tasks.findCallback(person.id);
        if (pending) return { topic: pending.callbackTopic };
        tasks.add({
          customerId: person.id,
          engagementId: null,
          callbackTopic: topic,
          task: `Call the customer back · ${callbackTopicLabels[topic]}`,
          dueOn: toWorkday(getToday()),
          assignedTo: null,
        });
        runAsCustomer({ engagementId: null, scope: "callback" }, () =>
          log("callback_requested", person.id, null, { subject: topic }),
        );
        return { topic };
      },
      uploadToCase(input) {
        const values = parse(customerUploadSchema, input);
        openOwn(values.engagementId);
        return upload("portal", values);
      },
    },
    intake: Object.fromEntries(
      ["get", "saveDraft", "submit"].map((name) => [
        name,
        (input) =>
          asOwner(input.engagementId, () => handlers.intake[name](input)),
      ]),
    ),
    documentRequirements: {
      list: ({ engagementId }) =>
        asOwner(engagementId, () =>
          handlers.documentRequirements.list({ engagementId }),
        ),
    },
  };

  // What one customer still has to do, for staff on the phone or at the desk.
  // The rule is the portal's own, whatever the access mode.
  function listActions({ customerId }) {
    store.find("customers", customerId);
    const { services, actions } = describeCustomer(customerId);
    return {
      items: actions.map((action) => ({
        ...action,
        service: services.find(({ id }) => id === action.serviceId) ?? null,
      })),
    };
  }

  return {
    guestLinks,
    customer,
    listActions,
    // Keeps the answers of one session apart from those of another.
    getGrantKey: () => (grant ? Object.values(grant).join(" ") : "none"),
    // Even an idempotent retry needs a current grant before returning a receipt.
    checkRetry(input) {
      const id = typeof input.id === "string" ? input.id : "";
      if (grant?.kind === "guest") openGuestLink();
      else if (grant?.kind === "signer" || id.startsWith("sig_"))
        openSignature(id);
      else if (id.startsWith("dlv_")) copies.open(openPortal().id, id);
      else if (id.startsWith("tic_")) tickets.get(openPortal().id, id);
      else if (input.engagementId) openOwn(input.engagementId);
      else openPortal();
    },
    setGrant(next) {
      grant = next;
    },
  };
}
