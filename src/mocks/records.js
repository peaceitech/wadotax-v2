import { getRequiredDocuments } from "../lib/workflow/documents.js";
import { getDefinitionVersion } from "../lib/workflow/intake.js";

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

export const createSubmission = ({ id, service, taxYear }, values) => ({
  id: id.replace("eng", "int"),
  engagementId: id,
  definitionVersion: getDefinitionVersion(service, taxYear),
  state: "draft",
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

const completeAnswers = {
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
  ...records
}) {
  const intakeSubmissions = engagements.map((engagement) => {
    const submission = createSubmission(engagement, {
      state: "submitted",
      context: { hasPriorReturn: true, priorSinTemporary: false },
      answers: completeAnswers[engagement.service] ?? completeAnswers.other,
      ...details[engagement.id]?.submission,
    });
    if (submission.state === "submitted")
      submission.submittedAt = engagement.closedAt ?? SUBMITTED_AT;
    return submission;
  });

  const documents = [];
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
    return getRequiredDocuments({
      ...engagement,
      answers: intakeSubmissions[index].answers,
    }).map(({ key }) => {
      const status =
        typeof progress === "string"
          ? progress
          : (progress[key] ?? (closedAt ? "accepted" : "missing"));
      const documentIds = status === "received" ? [receiveFile(id)] : [];
      return createRequirement(id, key, { status, documentIds });
    });
  });

  return {
    customers,
    engagements,
    intakeSubmissions,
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
    ...records,
  };
}
