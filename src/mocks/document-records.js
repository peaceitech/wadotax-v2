import { addDays, getToday } from "../lib/dates.js";

// Fictional files. A record describes a file that does not exist: no content
// is ever read, stored or shown.

const FIRST_NUMBER = 7000;

export const createDocument = (number, values) => ({
  id: `doc_${number}`,
  reference: `D-${number}`,
  engagementId: null,
  requirementKey: null,
  // The question that it came with, if any.
  ticketId: null,
  fileName: "Attachment.pdf",
  // Size of a file, or pages of a paper copy.
  sizeKb: 348,
  pages: null,
  location: null,
  source: "email",
  // One per arrival at the source, so that a repeated event adds nothing.
  eventId: null,
  // The same for identical copies.
  fingerprint: `fp_${number}`,
  status: "to_review",
  holdReason: null,
  rejectionReason: null,
  receivedAt: null,
  // Newest last: { event, at, actorId, actorType, detail }
  history: [],
  version: 1,
  ...values,
});

const sheets = ["sales_records", "general_ledger", "business_income"];
const toFileName = (key, label, index) =>
  `${label
    .split(/[,/]| or /)[0]
    .trim()
    .replaceAll(" ", "_")}.${
    sheets.includes(key) ? "xlsx" : index % 4 === 3 ? "jpg" : "pdf"
  }`;
const sourceFor = (customer, index) =>
  ({ registered: "portal", guest: "guest" })[customer.accessMode] ??
  ["whatsapp", "email", "paper"][index % 3];

/*
 * Files for the checklist items that are not missing.
 * items: [{ engagement, customer, key, label, status }]
 * `exceptions` changes the file of one item, by "engagementId key".
 */
export function buildDocuments(items, exceptions = {}, loose = []) {
  const today = getToday();
  let number = FIRST_NUMBER;
  const documents = items.map(
    ({ engagement, customer, key, label, status }, index) => {
      number += 1;
      const source = sourceFor(customer, index);
      const { closedAt } = engagement;
      const receivedAt =
        closedAt ?? `${addDays(today, -2 - (index % 9))}T14:10:00Z`;
      const entry = (event, values) => ({
        event,
        at: receivedAt,
        actorType: "staff",
        actorId: "usr_nora",
        detail: null,
        ...values,
      });
      const verified = status === "accepted";
      const paper = source === "paper";
      return createDocument(number, {
        engagementId: engagement.id,
        requirementKey: key,
        fileName: toFileName(key, label, index),
        sizeKb: 180 + ((index * 97) % 900),
        source,
        ...(paper && { pages: 2, location: "Tray A" }),
        eventId: `evt_${number}`,
        status: verified ? "verified" : "to_review",
        receivedAt,
        history: [
          entry("received", !paper && { actorType: "customer", actorId: null }),
          verified && entry("verified"),
        ].filter(Boolean),
        ...exceptions[`${engagement.id} ${key}`]?.({
          entry,
          receivedAt,
          label,
        }),
      });
    },
  );
  // Arrivals that belong to nobody yet, or that cannot be opened.
  for (const { minutes, ...values } of loose) {
    number += 1;
    const at = new Date(Date.parse(`${today}T14:00:00Z`) - minutes * 60000);
    const receivedAt = at.toISOString();
    documents.push(
      createDocument(number, {
        eventId: `evt_${number}`,
        receivedAt,
        ...values,
        history: [
          {
            event: "received",
            at: receivedAt,
            actorType: "sender",
            actorId: null,
            detail: null,
          },
        ],
      }),
    );
  }
  return documents.toSorted((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}
