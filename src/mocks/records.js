import { buildDocuments } from "./document-records.js";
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

// Every engagement starts with a draft invoice for the sample fee, if any.
export const createInvoice = ({ id, customerId, service }, offerings) => ({
  id: id.replace("eng", "inv"),
  reference: id.replace("eng_", "INV-"),
  engagementId: id,
  customerId,
  status: "draft",
  subtotal: offerings.find((item) => item.service === service).fee,
  version: 1,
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
  openInvoices = [],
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
    invoices: engagements.map((item) => ({
      ...createInvoice(item, serviceOfferings),
      status: item.closedAt
        ? "paid"
        : openInvoices.includes(item.id)
          ? "open"
          : "draft",
    })),
    serviceOfferings,
    staffUsers,
    dailySnapshots,
    activities: [],
    followUps: [],
    organizations: [],
    memberships: [],
    relationships: [],
    tickets: [],
    sinChangePrompts: [],
    sample,
    ...records,
  };
}
