import { addDays, getToday } from "../../lib/dates.js";

/*
 * Fictional history and links for the customers in customers.js. Days are
 * relative to today. Lists are newest first.
 */
const today = getToday();
const at = (days) => `${addDays(today, days)}T15:00:00Z`;

const activity = (
  index,
  customer,
  engagement,
  kind,
  days,
  { actor = "maya", direction = null, subject = null, body = null } = {},
) => ({
  id: `act_${index}`,
  customerId: `cus_${customer}`,
  engagementId: engagement && `eng_${engagement}`,
  kind,
  direction,
  subject,
  body,
  actorId: direction === "inbound" ? null : `usr_${actor}`,
  occurredAt: at(days),
});
const inbound = (body, subject) => ({ direction: "inbound", subject, body });
const outbound = (body, subject, actor) => ({
  direction: "outbound",
  subject,
  body,
  actor,
});

export const activities = [
  [1042, 3202, "document_received", 0, { subject: "T4 employment slips" }],
  [1037, 3201, "document_received", 0, { subject: "CRA letter, all pages" }],
  [
    1042,
    3202,
    "whatsapp",
    -1,
    inbound("Can I finish the rest of my intake by phone?"),
  ],
  [1041, 3207, "sms", -1, inbound("I dropped off my slips this morning.")],
  [
    1040,
    3203,
    "email",
    -2,
    outbound(
      "Please use your personal link to send the sales summary.",
      "Files for your GST/HST return",
      "daniel",
    ),
  ],
  [1039, 3227, "phone", -2, outbound("Confirmed who signs.", null, "aman")],
  [1042, 3225, "engagement_assigned", -4, { subject: "Daniel K." }],
  [1041, 3207, "engagement_opened", -6],
  [1039, 3204, "engagement_opened", -9],
].map((values, index) => activity(index + 1, ...values));

export const followUps = [
  {
    id: "fol_1",
    customerId: "cus_1041",
    engagementId: "eng_3207",
    task: "Confirm the new address",
    dueOn: addDays(today, 1),
    status: "open",
    assignedTo: "usr_nora",
    completedAt: null,
    version: 1,
  },
];

// Companies have their own ID. `customerId` is set when WadoTax also has a
// customer record for the company.
export const organizations = [
  {
    id: "org_018",
    reference: "ORG-018",
    displayName: "Selam Studio Inc.",
    fiscalYearEnd: null,
    customerId: null,
  },
  {
    id: "org_027",
    reference: "ORG-027",
    displayName: "Tesfaye Logistics Ltd.",
    fiscalYearEnd: "06-30",
    customerId: "cus_1039",
  },
  {
    id: "org_031",
    reference: "ORG-031",
    displayName: "Miller Home Care Inc.",
    fiscalYearEnd: "09-30",
    customerId: "cus_1027",
  },
];

// Being listed is not enough: staff must have verified the membership.
export const memberships = [
  ["org_018", 1042, "director", true],
  ["org_027", 1021, "director", true],
  ["org_027", 1041, "bookkeeper", false],
].map(([organizationId, customer, role, verified], index) => ({
  id: `mem_${index + 1}`,
  organizationId,
  customerId: `cus_${customer}`,
  role,
  verified,
}));

// A family link, seen from both sides. `authorized` means that staff recorded
// permission to discuss each other's file.
export const relationships = [
  [1042, 1041, "spouse", false],
  [1036, 1032, "sibling", true],
].map(([first, second, kind, authorized], index) => ({
  id: `rel_${index + 1}`,
  customerIds: [`cus_${first}`, `cus_${second}`],
  kind,
  authorized,
}));

// Questions and requests that are not a paid service.
export const tickets = [
  [
    502,
    1042,
    "question",
    "Copy of last year’s notice of assessment",
    "open",
    2,
  ],
  [498, 1041, "correction", "Change of address", "closed", null],
  [501, 1039, "billing", "Receipt for the last payment", "open", 1],
].map(([number, customer, kind, subject, status, days]) => ({
  id: `tic_${number}`,
  reference: `T-${number}`,
  customerId: `cus_${customer}`,
  kind,
  subject,
  status,
  assignedTo: "usr_aman",
  dueOn: days === null ? null : addDays(today, days),
}));

// Returning customers who are asked whether their SIN changed. Only this flag
// leaves the server: never the number or the reason.
export const sinChangePrompts = ["cus_1042"];

// Sent invoices that are not paid yet. Closed work is paid; the rest is draft.
export const openInvoices = ["eng_3225", "eng_3227"];
