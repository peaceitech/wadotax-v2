import * as services from "../../services/prototype.js";
import { getRequiredDocuments } from "../../lib/workflow/documents.js";
import { getIntakeQuestions } from "../../lib/workflow/intake.js";
import { getEngagementStatus } from "../../lib/workflow/status.js";

/*
 * The prototype edits one "case". The data behind it is separate records:
 * customer, engagement, intake, document requirements and invoice. This file
 * joins them for the prototype and saves changes back. New screens should use
 * the services directly and not copy the combined shape.
 */

const customerOf = (draft) => ({
  displayName: draft.name,
  accessMode: draft.accessMode,
  preferredLanguage: draft.language,
  identityVerified: draft.verified,
});
const engagementOf = (draft) => ({
  intakeChannel: draft.channel,
  craAuthorization: draft.cra,
  onHold: draft.hold,
});
const intakeOf = (draft) => ({
  context: draft.context,
  answers: draft.answers,
});

export function createBlankCase(offerings) {
  return {
    name: "",
    accessMode: "staff_assisted",
    language: "en",
    verified: false,
    service: "personal_t1",
    taxYear: 2026,
    channel: "whatsapp",
    cra: "unchecked",
    hold: false,
    context: { hasPriorReturn: false, priorSinTemporary: false },
    answers: {},
    confirmed: false,
    documents: {},
    feeCents: getFeeCents(offerings, "personal_t1"),
  };
}

export const getFeeCents = (offerings, service) =>
  offerings.find((item) => item.service === service).fee.amountCents;

// The work queue. A real screen should search and filter on the server.
export async function loadQueue(signal) {
  const [queue, invoices, offerings] = await Promise.all([
    services.engagements.list({ limit: 100 }, { signal }),
    services.invoices.list({}, { signal }),
    services.serviceOfferings.list({}, { signal }),
  ]);
  const fees = new Map(
    invoices.items.map(({ engagementId, subtotal }) => [
      engagementId,
      subtotal.amountCents,
    ]),
  );
  return {
    items: queue.items.map((item) => ({
      id: item.id,
      customerId: item.customerId,
      reference: item.customer.reference,
      name: item.customer.displayName,
      accessMode: item.customer.accessMode,
      verified: item.customer.identityVerified,
      service: item.service,
      taxYear: item.taxYear,
      channel: item.intakeChannel,
      status: item.status,
      feeCents: fees.get(item.id),
    })),
    offerings: offerings.items,
  };
}

export async function loadCase({ id, customerId }, signal) {
  const [customer, engagement, intake, requirements, invoices] =
    await Promise.all([
      services.customers.get({ id: customerId }, { signal }),
      services.engagements.get({ id }, { signal }),
      services.intake.get({ engagementId: id }, { signal }),
      services.documentRequirements.list({ engagementId: id }, { signal }),
      services.invoices.list({ engagementId: id }, { signal }),
    ]);
  return {
    records: {
      customer,
      engagement,
      intake,
      requirements: requirements.items,
    },
    draft: {
      name: customer.displayName,
      accessMode: customer.accessMode,
      language: customer.preferredLanguage,
      verified: customer.identityVerified,
      service: engagement.service,
      taxYear: engagement.taxYear,
      channel: engagement.intakeChannel,
      cra: engagement.craAuthorization,
      hold: engagement.onHold,
      context: intake.context,
      answers: intake.answers,
      confirmed: intake.state === "submitted",
      documents: Object.fromEntries(
        requirements.items.map(({ key, status }) => [key, status]),
      ),
      feeCents: invoices.items[0].subtotal.amountCents,
    },
  };
}

// Questions, checklist and status for edits that are not saved yet.
export function previewCase(draft) {
  const questions = getIntakeQuestions(draft);
  const documents = getRequiredDocuments(draft).map((item) => ({
    ...item,
    status: draft.documents[item.key] ?? "missing",
  }));
  return {
    questions,
    documents,
    status: getEngagementStatus({
      identityVerified: draft.verified,
      intakeConfirmed: draft.confirmed,
      onHold: draft.hold,
      questions,
      answers: draft.answers,
      requirementStatuses: documents.map(({ status }) => status),
    }),
  };
}

// The changed fields, or null. Records hold more fields than the draft edits.
function changesIn(record, values) {
  const changed = Object.entries(values).filter(
    ([key, value]) => JSON.stringify(record[key]) !== JSON.stringify(value),
  );
  return changed.length ? Object.fromEntries(changed) : null;
}

/*
 * Saves a draft in several calls, sending only what changed. `records` is what
 * was loaded, or {} for a new case. If a call fails, earlier ones stay saved:
 * `keep` receives the records after each step, so that a retry continues from
 * there and never creates the customer twice.
 */
export async function saveCase(records, draft, keep = () => {}) {
  const saved = { ...records };
  const store = (changes) => {
    Object.assign(saved, changes);
    keep({ ...saved });
  };

  if (!saved.customer)
    store({
      customer: await services.customers.create({
        ...customerOf(draft),
        type: draft.service === "corporate_t2" ? "corporation" : "individual",
        preferredChannel: draft.channel,
      }),
    });
  const customer = changesIn(saved.customer, {
    ...customerOf(draft),
    displayName: draft.name.trim(),
  });
  if (customer) {
    const { id, version } = saved.customer;
    store({
      customer: await services.customers.update({ id, version, ...customer }),
    });
  }

  if (!saved.engagement)
    store({
      engagement: await services.engagements.create({
        ...engagementOf(draft),
        customerId: saved.customer.id,
        service: draft.service,
        taxYear: draft.taxYear,
      }),
    });
  const { id: engagementId } = saved.engagement;
  const engagement = changesIn(saved.engagement, engagementOf(draft));
  if (engagement)
    store({
      engagement: await services.engagements.update({
        id: engagementId,
        version: saved.engagement.version,
        ...engagement,
      }),
    });

  if (!saved.intake)
    store({ intake: await services.intake.get({ engagementId }) });
  const confirmed = saved.intake.state === "submitted";
  if (
    changesIn(saved.intake, intakeOf(draft)) ||
    confirmed !== draft.confirmed
  ) {
    const input = {
      engagementId,
      version: saved.intake.version,
      ...intakeOf(draft),
    };
    // Staff may confirm with gaps. The engagement then needs follow-up.
    store({
      intake: draft.confirmed
        ? await services.intake.submit({ ...input, acceptIncomplete: true })
        : await services.intake.saveDraft(input),
    });
  }

  // The server adjusts the checklist to the saved answers, so read it again.
  const requirements = await services.documentRequirements.list({
    engagementId,
  });
  for (const { id, key, version, status } of requirements.items) {
    const next = draft.documents[key] ?? "missing";
    if (next !== status)
      await services.documentRequirements.update({ id, version, status: next });
  }

  return services.engagements.get({ id: engagementId });
}
