import { signatureFormLabels } from "../lib/labels.js";
import { changeReleaseSchema, createReleaseSchema } from "../lib/schemas.js";
import { getContactBlock } from "../lib/workflow/contact.js";
import { getReleaseState, isOpenToCustomer } from "../lib/workflow/delivery.js";
import { ServiceError } from "../services/errors.js";

/*
 * Copies that staff release to a customer. A release names the files, their
 * versions, one recipient and one way. Reading it compares all of them with
 * the records of today, so a changed recipient, a revoked authority or a
 * newer revision stops access at once. No file exists, and nothing is sent.
 */
export function createDeliveryOperations({
  store,
  parse,
  allow,
  log,
  getActor,
  checkAuthority,
  requirementsOf,
  staffName,
  links,
  getApproval,
  getVerifiedSignature,
}) {
  const now = () => new Date().toISOString();
  const caseOf = ({ engagementId }) => store.find("engagements", engagementId);
  const refuse = (field, message) => {
    throw new ServiceError("validation_failed", {
      fields: { [field]: message },
    });
  };
  const isAuthorized = (engagement) => {
    try {
      checkAuthority(engagement);
      return true;
    } catch {
      return false;
    }
  };

  // Everything that was approved. Drafts, rejected, held and unchecked files,
  // certificates and notes are never in the list.
  function filesOf(engagement) {
    const approval = getApproval(engagement);
    const signature = getVerifiedSignature(engagement);
    const labels = Object.fromEntries(
      requirementsOf(engagement).map(({ key, label }) => [key, label]),
    );
    return [
      approval && {
        key: `work:${approval.revision}`,
        label: "Approved work",
        detail: `Revision ${approval.revision}`,
      },
      signature && {
        key: `signature:${signature.id}`,
        label: `Signed ${signatureFormLabels[signature.form]}`,
        detail: `Revision ${signature.revision}`,
      },
      ...store
        .all("documents")
        .filter(
          (item) =>
            item.engagementId === engagement.id && item.status === "verified",
        )
        .map((item) => ({
          key: `document:${item.id}`,
          label: labels[item.requirementKey] ?? item.fileName,
          detail: item.reference,
        })),
    ].filter(Boolean);
  }

  /* Who may receive them */

  const membersOf = ({ customerId, organizationId }) =>
    store.find("customers", customerId).type === "corporation" && organizationId
      ? links
          .membersOf(organizationId)
          .filter(({ scope }) => ["services", "summaries"].includes(scope))
      : [];
  // The customer, and for a company also its verified members.
  const recipientIdsOf = (engagement) => [
    engagement.customerId,
    ...membersOf(engagement).map(({ customerId }) => customerId),
  ];
  const linkOf = (engagement, recipientId) =>
    membersOf(engagement).find(({ customerId }) => customerId === recipientId)
      ?.id ?? null;
  // `saved` is an earlier release. It needs the same link and contact details
  // as before, so confirming a person again never reopens it.
  function recipientBlock(engagement, recipientId, saved = {}) {
    const recipient = store.find("customers", recipientId);
    if (recipient.contactRestricted) return "restricted";
    if (
      !isAuthorized(engagement) ||
      !recipientIdsOf(engagement).includes(recipientId) ||
      (saved.membershipId &&
        saved.membershipId !== linkOf(engagement, recipientId))
    )
      return "authority";
    if (
      saved.contactRevision &&
      saved.contactRevision !== recipient.contactRevision
    )
      return "contact_changed";
    return recipient.contactVerified ? null : "unverified";
  }
  function describeRecipient(engagement, recipientId) {
    const recipient = store.find("customers", recipientId);
    const block = recipientBlock(engagement, recipientId);
    // By email or in person, a company receives through a verified member.
    const isPerson = recipient.type === "individual";
    return {
      id: recipient.id,
      displayName: recipient.displayName,
      block,
      methods: block
        ? []
        : [
            recipient.accessMode === "registered" && "portal",
            isPerson &&
              !getContactBlock(recipient, "email") &&
              "protected_email",
            isPerson && "pickup",
          ].filter(Boolean),
    };
  }

  /* Releases */

  function blockOf(release) {
    const engagement = caseOf(release);
    const block = recipientBlock(engagement, release.recipientId, release);
    if (block) return block;
    const approved = filesOf(engagement).map(({ key }) => key);
    return release.files.every(({ key }) => approved.includes(key))
      ? null
      : "file_changed";
  }
  const stateOf = (release) => getReleaseState(release, blockOf(release));
  function present(release) {
    const { contactRevision, membershipId, approvedBy, ...values } = release;
    const state = stateOf(release);
    const { reference, service, taxYear } = caseOf(release);
    return {
      ...values,
      state,
      block: state === "on_hold" ? blockOf(release) : null,
      recipientName: store.find("customers", release.recipientId).displayName,
      approvedByName: staffName(approvedBy),
      engagement: { id: release.engagementId, reference, service, taxYear },
    };
  }
  const record = (kind, release) =>
    log(kind, caseOf(release).customerId, release.engagementId, {
      subject: release.files.map(({ label }) => label).join(", "),
    });
  function edit(input) {
    allow("documents.release");
    const { id, version } = parse(changeReleaseSchema, input);
    const release = store.find("releases", id);
    if (release.version !== version) throw new ServiceError("stale_record");
    return release;
  }
  const change = ({ id, version }, changes) =>
    store.update("releases", { id, version, ...changes });

  const operations = {
    // For one case, with what can be released, or for one customer.
    list({ engagementId, customerId }) {
      const items = store
        .all("releases")
        .filter((item) =>
          engagementId
            ? item.engagementId === engagementId
            : caseOf(item).customerId === customerId,
        )
        .map(present);
      if (!engagementId) return { items };
      const engagement = store.find("engagements", engagementId);
      return {
        items,
        files: filesOf(engagement),
        recipients: recipientIdsOf(engagement).map((id) =>
          describeRecipient(engagement, id),
        ),
      };
    },
    create(input) {
      allow("documents.release");
      const { fileKeys, engagementId, recipientId, method } = parse(
        createReleaseSchema,
        input,
      );
      const engagement = store.find("engagements", engagementId);
      checkAuthority(engagement);
      const files = filesOf(engagement).filter(({ key }) =>
        fileKeys.includes(key),
      );
      if (files.length !== new Set(fileKeys).size)
        refuse("fileKeys", "Choose approved files of this case.");
      if (!recipientIdsOf(engagement).includes(recipientId))
        refuse("recipientId", "Choose a recipient of this case.");
      const recipient = describeRecipient(engagement, recipientId);
      if (recipient.block)
        throw new ServiceError("contact_blocked", {
          fields: { recipientId: recipient.block },
        });
      if (!recipient.methods.includes(method))
        refuse("method", "This person cannot receive it this way.");
      const twice = store
        .all("releases")
        .some(
          (item) =>
            item.recipientId === recipientId &&
            item.method === method &&
            ["approved", "released", "opened"].includes(stateOf(item)) &&
            item.files.some(({ key }) => fileKeys.includes(key)),
        );
      if (twice) refuse("fileKeys", "One of these files is already released.");
      const release = store.insert("releases", {
        id: `dlv_${store.all("releases").length + 1}`,
        engagementId,
        recipientId,
        method,
        files,
        contactRevision: store.find("customers", recipientId).contactRevision,
        membershipId: linkOf(engagement, recipientId),
        approvedBy: getActor().actorId,
        approvedAt: now(),
        deliveredAt: null,
        openedAt: null,
        withdrawnAt: null,
        version: 1,
      });
      record("copy_released", release);
      return present(release);
    },
    // The simulated email went out, or the copy was collected.
    recordDelivery(input) {
      const release = edit(input);
      if (stateOf(release) !== "approved") throw new ServiceError("conflict");
      const saved = change(release, { deliveredAt: now() });
      record("copy_delivered", saved);
      return present(saved);
    },
    withdraw(input) {
      const release = edit(input);
      if (["withdrawn", "delivered"].includes(stateOf(release)))
        throw new ServiceError("conflict");
      const saved = change(release, { withdrawnAt: now() });
      record("copy_withdrawn", saved);
      return present(saved);
    },
  };

  /* For the recipient, in the portal */

  const mine = (customerId) =>
    store
      .all("releases")
      .filter(
        (item) =>
          item.method === "portal" &&
          item.recipientId === customerId &&
          isOpenToCustomer(stateOf(item)),
      );
  const presentCopies = (release) => {
    const { service, taxYear, periodStart, periodEnd, customerId } =
      caseOf(release);
    return release.files.map(({ key, label, detail }) => ({
      id: `${release.id}/${key}`,
      label,
      // The number of a received file is for the team.
      detail: key.startsWith("document:") ? null : detail,
      subjectName: store.find("customers", customerId).displayName,
      service,
      taxYear,
      periodStart,
      periodEnd,
      releasedAt: release.approvedAt,
      opened: Boolean(release.openedAt),
    }));
  };
  return {
    operations,
    listFor: (customerId) => mine(customerId).flatMap(presentCopies),
    // Checks everything again. An old or foreign ID looks unknown.
    open(customerId, id) {
      for (const release of mine(customerId)) {
        const copy = presentCopies(release).find((item) => item.id === id);
        if (!copy) continue;
        if (!release.openedAt)
          record("copy_opened", change(release, { openedAt: now() }));
        return copy;
      }
      throw new ServiceError("not_found");
    },
  };
}
