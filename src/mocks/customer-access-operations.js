import { getLocalTime, getToday } from "../lib/dates.js";
import {
  createGuestLinkSchema,
  customerUploadSchema,
  guestUploadSchema,
  revokeGuestLinkSchema,
} from "../lib/schemas.js";
import {
  getCustomerProgress,
  getGuestLinkState,
} from "../lib/workflow/customer-access.js";
import { ServiceError } from "../services/errors.js";

const DAY = 86_400_000;
const COMPLETED_SHOWN = 3;

/*
 * What guests and registered customers may reach, and the guest links that
 * staff manage. A customer's answer is built here field by field, never by
 * passing on a staff record.
 *
 * `grant` is the open session: { kind: "guest", linkId } or
 * { kind: "portal", customerId }. Every call checks it again, so a link that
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
  handlers,
}) {
  let grant = null;

  /* Guest links, for staff */

  // The secret part of a link is shown once, when it is made. A real server
  // keeps only a hash of it.
  const createToken = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(24)), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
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

  // The same answer for an unknown, expired or revoked link.
  function openGuestLink(scope) {
    if (grant?.kind !== "guest") throw new ServiceError("guest_link_expired");
    const link = store.all("guestLinks").find(({ id }) => id === grant.linkId);
    if (!link || getGuestLinkState(link) !== "active")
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
  // "missing", "received" or "not_needed". How staff judged it stays inside.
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
    const progress = getCustomerProgress(item);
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
      intakeOpen: !engagement.closedAt && item.intake.state !== "submitted",
      intakeStarted: item.intake.state === "draft",
      documents: documents.map(describeItem),
    };
  }
  // One thing to do now: answers first, then files, then a decision.
  function getNextAction(services) {
    for (const item of services)
      if (item.intakeOpen)
        return {
          kind: "intake",
          serviceId: item.id,
          started: item.intakeStarted,
        };
    for (const item of services) {
      const document = item.documents.find(
        ({ status }) => status === "missing",
      );
      if (document) return { kind: "upload", serviceId: item.id, document };
    }
    const waiting = services.find(({ progress }) =>
      ["needs_approval", "needs_reply"].includes(progress.status),
    );
    return waiting
      ? { kind: waiting.progress.status, serviceId: waiting.id }
      : { kind: "none" };
  }

  const asOwner = (engagementId, run) => {
    openOwn(engagementId);
    return runAsCustomer(
      { engagementId, scope: "intake", source: "portal" },
      run,
    );
  };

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
      // The link decides the case and the item. The guest only adds a file.
      uploadToLink(input) {
        const { link } = openGuestLink("upload");
        const { sample } = parse(guestUploadSchema, input);
        return upload("guest", { ...link, sample });
      },
      getHome() {
        const person = openPortal();
        const own = store
          .all("engagements")
          .filter((item) => item.customerId === person.id && isAllowed(item));
        const services = own
          .filter(({ closedAt }) => !closedAt)
          .map(presentService);
        return {
          customer: {
            displayName: person.displayName,
            type: person.type,
            reference: person.reference,
          },
          nextAction: getNextAction(services),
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
          appointments: store
            .all("appointments")
            .filter(
              (item) =>
                item.customerId === person.id &&
                item.status === "booked" &&
                getToday(new Date(item.startsAt)) >= getToday(),
            )
            .toSorted((a, b) => a.startsAt.localeCompare(b.startsAt))
            .map(({ id, startsAt, kind }) => ({
              id,
              startsAt,
              date: getToday(new Date(startsAt)),
              time: getLocalTime(new Date(startsAt)),
              kind,
            })),
          invoices: listIssuedInvoices(own.map(({ id }) => id)),
          // Staff cannot release a file yet, so there is never one.
          downloads: [],
        };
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

  return {
    guestLinks,
    customer,
    // Keeps the answers of one session apart from those of another.
    getGrantKey: () => (grant ? Object.values(grant).join(" ") : "none"),
    // Even an idempotent retry needs a current grant before returning a receipt.
    checkRetry(input) {
      if (grant?.kind === "guest") openGuestLink();
      else if (input.engagementId) openOwn(input.engagementId);
      else openPortal();
    },
    setGrant(next) {
      grant = next;
    },
  };
}
