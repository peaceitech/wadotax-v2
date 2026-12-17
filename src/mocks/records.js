import { buildDocuments } from "./document-records.js";
import { addDays } from "../lib/dates.js";
import { getWorkLabel } from "../lib/labels.js";
import { getInvoiceTotals, SAMPLE_TAX_RATE } from "../lib/workflow/billing.js";
import { getRequiredDocuments } from "../lib/workflow/documents.js";
import { getChecklist, getDefinitionVersion } from "../lib/workflow/intake.js";
import {
  getQuestionnaire,
  getQuestionnaireVersion,
} from "../lib/workflow/questionnaires.js";

// Builders for fictional records, shared by the datasets and the mock server.

export const createCustomer = (number, displayName, values) => ({
  id: `cus_${number}`,
  reference: `WT-${number}`,
  type: "individual",
  displayName,
  email: null,
  phone: null,
  province: "ON",
  preferredLanguage: "en",
  preferredChannel: "email",
  accessMode: "staff_assisted",
  identityVerified: true,
  firstChannel: values?.preferredChannel ?? "email",
  contactRestricted: false,
  contactVerified: false,
  // Counts each change of email or phone. Changing back is a change too.
  contactRevision: 1,
  consents: { whatsapp: "unknown", sms: "unknown", email: "unknown" },
  craAccess: "unchecked",
  customerSince: null,
  loyalty: { tier: null, referrals: 0 },
  version: 1,
  ...values,
});

export const createEngagement = (number, customerId, service, values) => ({
  id: `eng_${number}`,
  reference: `E-${number}`,
  customerId,
  organizationId: null,
  service,
  taxYear: 2026,
  periodStart: null,
  periodEnd: null,
  intakeChannel: "email",
  assignedTo: null,
  stage: "open",
  priority: "normal",
  dueOn: null,
  onHold: false,
  craAuthorization: "unchecked",
  openedAt: new Date().toISOString(),
  closedAt: null,
  version: 1,
  ...values,
});

// `sample` uses the short questions of the original prototype.
export const createSubmission = (
  { id, service, taxYear },
  values,
  sample = false,
) => ({
  id: id.replace("eng", "int"),
  engagementId: id,
  definitionVersion: (sample ? getDefinitionVersion : getQuestionnaireVersion)(
    service,
    taxYear,
  ),
  state: "draft",
  step: "details",
  // Who saved last, apart from how the customer is served.
  savedAt: null,
  savedBy: null,
  context: { hasPriorReturn: false, priorSinTemporary: false },
  answers: {},
  submittedAt: null,
  version: 1,
  ...values,
});

export const createRequirement = (engagementId, key, values) => ({
  id: `${engagementId.replace("eng", "req")}_${key}`,
  engagementId,
  key,
  status: "missing",
  requestedAt: null,
  documentIds: [],
  version: 1,
  ...values,
});

const feeOf = (service, offerings) =>
  offerings.find((item) => item.service === service).fee;

// Every engagement starts with a draft invoice for the sample fee. Without
// one, the draft is empty and staff add the price.
export function createInvoice(engagement, offerings, number, values) {
  const fee = feeOf(engagement.service, offerings);
  return {
    id: `inv_${number}`,
    reference: `INV-${number}`,
    engagementId: engagement.id,
    customerId: engagement.customerId,
    state: "draft",
    issuedOn: null,
    issuedBy: null,
    dueOn: null,
    billTo: null,
    taxMode: "added",
    taxRate: SAMPLE_TAX_RATE,
    lines: fee
      ? [
          {
            description: getWorkLabel(engagement),
            quantity: 1,
            unitCents: fee.amountCents,
          },
        ]
      : [],
    history: [],
    version: 1,
    ...values,
  };
}
// The invoice of the original prototype: one fee, and no payments.
export const createSampleInvoice = (
  { id, customerId, service },
  offerings,
) => ({
  id: id.replace("eng", "inv"),
  reference: id.replace("eng_", "INV-"),
  engagementId: id,
  customerId,
  status: "draft",
  subtotal: feeOf(service, offerings),
  version: 1,
});

// Issued invoices and their payments. See data/invoices.js.
function buildBilling({
  engagements,
  customers,
  organizations,
  offerings,
  issued,
}) {
  const payments = [];
  const invoices = engagements.map((engagement) => {
    const number = Number(engagement.id.split("_")[1]);
    const { closedAt } = engagement;
    const draft = createInvoice(engagement, offerings, number);
    const given =
      issued[engagement.id] ??
      (closedAt && {
        issuedOn: closedAt.slice(0, 10),
        dueOn: addDays(closedAt.slice(0, 10), 14),
      });
    if (!given || !draft.lines.length) return draft;
    const customer = customers.find(({ id }) => id === engagement.customerId);
    const organization = organizations.find(
      ({ id }) => id === engagement.organizationId,
    );
    const { issuedOn, dueOn, extraLines = [], taxMode = "added" } = given;
    const actorId = "usr_maya";
    const invoice = {
      ...draft,
      state: "issued",
      issuedOn,
      dueOn,
      taxMode,
      issuedBy: actorId,
      billTo: {
        name: customer.displayName,
        reference: customer.reference,
        organization:
          organization && !organization.customerId
            ? organization.displayName
            : null,
      },
      lines: [...draft.lines, ...extraLines],
      history: ["created", "issued"].map((event) => ({
        event,
        at: `${issuedOn}T15:00:00Z`,
        actorId,
      })),
    };
    const received =
      given.payments ??
      (closedAt
        ? [
            [
              getInvoiceTotals(invoice).totalCents,
              "e_transfer",
              `DEMO-${number}`,
              issuedOn,
            ],
          ]
        : []);
    for (const [amountCents, method, reference, receivedOn] of received)
      payments.push({
        id: `pay_${payments.length + 1}`,
        customerId: customer.id,
        amountCents,
        method,
        reference,
        receivedOn,
        allocations: [{ invoiceId: invoice.id, amountCents }],
        recordedBy: actorId,
        recordedAt: `${receivedOn}T15:00:00Z`,
      });
    return invoice;
  });
  return { invoices, payments };
}

export const createPreparation = (engagementId, values) => ({
  id: engagementId.replace("eng", "prep"),
  engagementId,
  revision: 1,
  state: "preparing",
  // One decision for each check, by key.
  checks: {},
  workingFile: null,
  submittedBy: null,
  submittedAt: null,
  reviewerId: null,
  approval: null,
  authorization: null,
  history: [],
  version: 1,
  ...values,
});

const SUBMITTED_AT = "2026-12-01T15:00:00Z";
const RECEIVED_AT = "2026-12-08T14:10:00Z";

const complete = {
  contactCurrent: "yes",
  identityHelp: "no",
  periodCorrect: "yes",
  periodNeeded: "Fictional dates on file",
};
const completeAnswers = {
  personal_t1: {
    ...complete,
    addressCurrent: "yes",
    newAddress: "Fictional address on file",
    sinChange: "no_change",
    movedToCanada: "no",
    residence: "ontario",
    maritalStatus: "single",
    maritalChanged: "no",
    dependants: "no",
    incomeSources: ["employment", "investments"],
  },
  corporate_t2: {
    ...complete,
    providedBy: "director",
    firstReturn: "no",
    payroll: "yes",
    dividends: "no",
    shareholderLoans: "no",
    assets: "no",
    ownershipChanged: "no",
    foreignTransactions: "no",
  },
  gst_hst: {
    ...complete,
    businessType: "sole_proprietor",
    gstMethod: "regular_method",
    sales: "yes",
    foreignSales: "no",
    purchases: "yes",
    equipment: "no",
  },
  bookkeeping: {
    ...complete,
    recordKeeping: "spreadsheet",
    accountCount: "one",
    creditCards: "no",
    payroll: "no",
    cashSales: "no",
    unpaidInvoices: "no",
  },
  cra_letter: {
    ...complete,
    letterSubject: "cra_review",
    hasDeadline: "no",
    alreadyReplied: "no",
    proofRequested: "yes",
    paymentMade: "no",
  },
  form: {
    ...complete,
    formType: "benefits_form",
    formFor: "myself",
    previousApplication: "no",
    supportingLetter: "yes",
    otherSigner: "no",
  },
};
const sampleAnswers = {
  personal_t1: {
    addressUnchanged: "yes",
    residency: "continuing_resident",
    maritalStatus: "single",
    dependants: "no",
    selfEmployed: "no",
  },
  other: { period: "2026", scope: "Annual review", authorityConfirmed: "yes" },
};

/*
 * Fills in the records behind each engagement: intake, document checklist,
 * files and invoice. `details` describes how far each one is, by engagement:
 *   submission  changes to a complete, submitted intake
 *   documents   one status for the whole checklist, or one per document key
 */
export function buildTables({
  customers,
  engagements,
  details = {},
  serviceOfferings,
  staffUsers,
  dailySnapshots = {},
  issuedInvoices = {},
  sample = false,
  documentFixtures = {},
  ...records
}) {
  const {
    documentExceptions = {},
    replacementsNeeded = [],
    looseDocuments = [],
    documentRequests = [],
  } = documentFixtures;
  const intakeSubmissions = engagements.map((engagement) => {
    const { service } = engagement;
    const submission = createSubmission(
      engagement,
      {
        state: "submitted",
        step: "review",
        context: { hasPriorReturn: true, priorSinTemporary: false },
        answers: sample
          ? (sampleAnswers[service] ?? sampleAnswers.other)
          : completeAnswers[service],
        ...details[engagement.id]?.submission,
      },
      sample,
    );
    if (submission.state === "submitted")
      submission.submittedAt = engagement.closedAt ?? SUBMITTED_AT;
    return submission;
  });
  const documentsFor = (engagement, answers) =>
    sample
      ? getRequiredDocuments({ ...engagement, answers })
      : getChecklist(getQuestionnaire(engagement), answers);

  let documents = [];
  const received = [];
  const receiveFile = (engagementId) => {
    const number = documents.length + 1;
    documents.push({
      id: `doc_${number}`,
      engagementId,
      fileName: `sample-file-${number}.pdf`,
      receivedAt: RECEIVED_AT,
    });
    return `doc_${number}`;
  };
  const documentRequirements = engagements.flatMap((engagement, index) => {
    const { id, closedAt } = engagement;
    const progress = details[id]?.documents ?? {};
    const needed = documentsFor(engagement, intakeSubmissions[index].answers);
    return needed.map(({ key, label }) => {
      const status =
        typeof progress === "string"
          ? progress
          : (progress[key] ?? (closedAt ? "accepted" : "missing"));
      if (!sample) {
        // The files decide whether an item was received or accepted.
        const item = `${id} ${key}`;
        if (
          ["received", "accepted"].includes(status) ||
          replacementsNeeded.includes(item)
        )
          received.push({
            engagement,
            customer: customers.find(({ id }) => id === engagement.customerId),
            key,
            label,
            status,
          });
        const request = documentRequests.find(
          (item) => item.engagementId === id && item.keys.includes(key),
        );
        return createRequirement(id, key, {
          requestedAt: request?.requestedAt ?? null,
        });
      }
      const documentIds = status === "received" ? [receiveFile(id)] : [];
      return createRequirement(id, key, { status, documentIds });
    });
  });

  if (!sample)
    documents = buildDocuments(received, documentExceptions, looseDocuments);

  return {
    customers,
    engagements,
    documentRequests,
    intakeSubmissions,
    intakeVersions: [],
    documentRequirements,
    documents,
    ...(sample
      ? {
          invoices: engagements.map((item) =>
            createSampleInvoice(item, serviceOfferings),
          ),
          payments: [],
        }
      : buildBilling({
          engagements,
          customers,
          organizations: records.organizations ?? [],
          offerings: serviceOfferings,
          issued: issuedInvoices,
        })),
    serviceOfferings,
    staffUsers,
    dailySnapshots,
    activities: [],
    followUps: [],
    appointments: [],
    conversationReads: [],
    guestLinks: [],
    organizations: [],
    memberships: [],
    proofs: [],
    practiceEvents: [],
    offices: [],
    relationships: [],
    tickets: [],
    ticketEntries: [],
    signatures: [],
    releases: [],
    preparations: [],
    sinChangePrompts: [],
    sample,
    ...records,
  };
}
