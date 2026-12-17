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
  {
    actor = "maya",
    direction = null,
    subject = null,
    body = null,
    occurredAt = at(days),
  } = {},
) => ({
  id: `act_${index}`,
  customerId: `cus_${customer}`,
  engagementId: engagement && `eng_${engagement}`,
  kind,
  direction,
  subject,
  body,
  actorId: direction === "inbound" ? null : `usr_${actor}`,
  occurredAt,
});
// A moment ago, so that WhatsApp still allows free text.
const recently = new Date(Date.now() - 95 * 60_000).toISOString();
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
    0,
    {
      ...inbound("Can I finish the rest of my intake by phone?"),
      occurredAt: recently,
    },
  ],
  [1041, 3207, "sms", -1, inbound("I dropped off my slips this morning.")],
  [
    1036,
    3212,
    "email",
    -1,
    inbound("Where do I add my investment slips?", "My slips"),
  ],
  [
    1040,
    3203,
    "email",
    -1,
    inbound("Can I use the link from my phone?", "Upload link"),
  ],
  [
    1037,
    3201,
    "note",
    -1,
    { body: "Contact paused. A supervisor reviews this file first." },
  ],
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
  [
    1034,
    3208,
    "whatsapp",
    -3,
    inbound("Thanks, I will look for the receipts."),
  ],
  [1042, 3225, "engagement_assigned", -4, { subject: "Daniel K." }],
  [1041, 3207, "engagement_opened", -6],
  [1039, 3204, "engagement_opened", -9],
].map((values, index) => activity(index + 1, ...values));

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
  ["org_027", 1042, "bookkeeper", false],
  ["org_031", 1024, "director", true],
].map(([organizationId, customer, role, verified], index) => ({
  id: `mem_${index + 1}`,
  organizationId,
  customerId: `cus_${customer}`,
  role,
  state: verified ? "verified" : "pending",
  scope: verified ? "services" : "upload",
  proofId: verified ? "director_" + customer : null,
  verifiedBy: verified ? "usr_maya" : null,
  verifiedAt: verified ? at(-30) : null,
  version: 1,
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
  version: 1,
}));

// Questions and requests that are not a paid service.
const ticketRows = [
  [
    502,
    1042,
    "question",
    "Copy of last year’s notice of assessment",
    "open",
    2,
    "whatsapp",
  ],
  [498, 1041, "correction", "Change of address", "closed", null, "phone"],
  [501, 1039, "billing", "Receipt for the last payment", "open", 1, "website"],
];
export const tickets = ticketRows.map(
  ([number, customer, kind, subject, status, days, channel]) => ({
    id: `tic_${number}`,
    reference: `T-${number}`,
    customerId: `cus_${customer}`,
    kind,
    subject,
    status,
    channel,
    engagementId: null,
    activityId: null,
    priority: "normal",
    assignedTo: "usr_aman",
    dueOn: days === null ? null : addDays(today, days),
    escalatedAt: null,
    disposition: status === "closed" ? "answered" : null,
    notice: null,
    createdAt: at(-3),
    version: 1,
  }),
);
// What the customer asked, in one entry each.
export const ticketEntries = [
  [502, "Can you give me a copy of last year’s notice of assessment?"],
  [498, "I moved. Please change my mailing address."],
  [501, "Can we have a receipt for our last payment?"],
].map(([number, body], index) => ({
  id: `ent_${index + 1}`,
  ticketId: `tic_${number}`,
  kind: "message",
  body,
  event: null,
  detail: null,
  at: at(-3),
  actorId: null,
}));

// Returning customers who are asked whether their SIN changed. Only this flag
// leaves the server: never the number or the reason.
export const sinChangePrompts = ["cus_1042"];
