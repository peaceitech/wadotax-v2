import { addDays, getToday } from "../../lib/dates.js";
import { createPreparation } from "../records.js";

/*
 * Fictional preparation work, with one case at each step. A decision without
 * a stamp counts for the evidence that the case starts with.
 */
const at = (days) => `${addDays(getToday(), -days)}T15:00:00Z`;
const event = (event, days, actorId, values) => ({
  event,
  checkKey: null,
  detail: null,
  note: null,
  evidence: null,
  revision: 1,
  at: at(days),
  actorId,
  ...values,
});
const confirm = (by, days, keys) => ({
  checks: Object.fromEntries(
    keys.map((key) => [
      key,
      { decision: "confirmed", by, at: at(days), stamp: null },
    ]),
  ),
  events: keys.map((checkKey) => event("confirmed", days, by, { checkKey })),
});
const fileOf = (number, by, days) => ({
  workingFile: {
    name: `E-${number}_working_file_r1.pdf`,
    revision: 1,
    by,
  },
  events: [
    event("working_file", days, by, {
      checkKey: "summary",
      detail: `E-${number}_working_file_r1.pdf`,
    }),
  ],
});

const DANIEL = "usr_daniel";
const MAYA = "usr_maya";
const gst = [
  "identity",
  "period",
  "account",
  "sales",
  "expenses",
  "documents",
  "summary",
];
const t2 = [
  "identity",
  "company",
  "period",
  "statements",
  "previous",
  "corporate",
  "documents",
  "summary",
];

// Two checks done, and the rest still to do.
const t1Work = confirm(MAYA, 1, ["identity", "household"]);
// Prepared by Daniel, and waiting for Maya's review.
const gstFile = fileOf(3225, DANIEL, 2);
const gstWork = confirm(DANIEL, 2, gst);
// Approved by Maya, and waiting for the customer.
const t2File = fileOf(3216, DANIEL, 4);
const t2Work = confirm(DANIEL, 4, t2);

export const preparations = [
  createPreparation("eng_3220", {
    checks: t1Work.checks,
    history: [event("started", 2, MAYA), ...t1Work.events],
  }),
  createPreparation("eng_3225", {
    state: "in_review",
    checks: gstWork.checks,
    workingFile: gstFile.workingFile,
    submittedBy: DANIEL,
    submittedAt: at(1),
    reviewerId: MAYA,
    history: [
      event("started", 4, DANIEL),
      ...gstFile.events,
      ...gstWork.events,
      event("submitted", 1, DANIEL, { detail: "Maya Bekele" }),
    ],
  }),
  createPreparation("eng_3216", {
    state: "approved",
    checks: t2Work.checks,
    workingFile: t2File.workingFile,
    submittedBy: DANIEL,
    submittedAt: at(3),
    reviewerId: MAYA,
    approval: { by: MAYA, at: at(2), revision: 1 },
    history: [
      event("started", 6, DANIEL),
      ...t2File.events,
      ...t2Work.events,
      event("submitted", 3, DANIEL, { detail: "Maya Bekele" }),
      event("approved", 2, MAYA),
    ],
  }),
  ...["eng_3213", "eng_3214", "eng_3227"].map((id) =>
    createPreparation(id, { history: [event("started", 3, MAYA)] }),
  ),
];
