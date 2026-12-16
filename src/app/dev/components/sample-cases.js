// Fictional records for the component showcase only.
export const statuses = {
  intake: {
    label: "Intake",
    variant: "info",
    nextAction: "Continue intake",
  },
  missing_documents: {
    label: "Missing files",
    variant: "warning",
    nextAction: "Check missing files",
  },
  review: {
    label: "Review",
    variant: "review",
    nextAction: "Review files",
  },
  ready: {
    label: "Ready",
    variant: "success",
    nextAction: "Open case",
  },
};

export const sampleCases = [
  {
    id: "eng_1",
    customer: "Selam Bekele",
    reference: "C-1042",
    service: "Personal T1",
    access: "Staff-assisted",
    status: "intake",
  },
  {
    id: "eng_2",
    customer: "Liya Abdi",
    reference: "C-1043",
    service: "GST/HST",
    access: "Guest link",
    status: "missing_documents",
  },
  {
    id: "eng_3",
    customer: "Noah Tesfaye",
    reference: "C-1044",
    service: "Corporate T2",
    access: "Portal",
    status: "review",
  },
  {
    id: "eng_4",
    customer: "Aman Girma",
    reference: "C-1045",
    service: "Bookkeeping",
    access: "Staff-assisted",
    status: "ready",
  },
];
