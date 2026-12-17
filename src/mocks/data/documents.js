// Files that differ from the usual ones, so that every part of the document
// workflow has an example. See ../document-records.js.
export const documentExceptions = {
  // Handed in at the desk and not scanned yet.
  "eng_3212 t4_slips": ({ entry }) => ({
    fileName: "T4 employment slips",
    source: "paper",
    sizeKb: null,
    pages: 2,
    location: "Tray B",
    status: "awaiting_scan",
    history: [entry("received", { detail: "Tray B" })],
  }),
  // Cannot be read, so the item is missing again.
  "eng_3203 sales_records": ({ entry }) => ({
    fileName: "Sales_records.jpg",
    status: "rejected",
    rejectionReason: "unreadable",
    history: [
      entry("received", { actorType: "customer", actorId: null }),
      entry("rejected", { detail: "unreadable" }),
    ],
  }),
};
// Items that have a file even though the checklist says they are missing.
export const replacementsNeeded = ["eng_3203 sales_records"];

export const looseDocuments = [
  {
    minutes: 30,
    source: "whatsapp",
    fileName: "IMG_4821.jpg",
    sizeKb: 685,
    status: "unmatched",
  },
  {
    minutes: 95,
    source: "email",
    fileName: "Scan_0032.pdf",
    sizeKb: 412,
    status: "unmatched",
  },
  {
    minutes: 140,
    source: "email",
    fileName: "Attachments.zip",
    sizeKb: 2310,
    status: "on_hold",
    holdReason: "unsupported_type",
  },
];

// Requests that staff already made. Nothing was sent.
export const documentRequests = [
  {
    id: "drq_1",
    engagementId: "eng_3208",
    keys: ["t4_slips"],
    channel: "email",
    message: "",
    requestedBy: "usr_daniel",
    requestedAt: "2026-12-14T15:30:00Z",
  },
];
