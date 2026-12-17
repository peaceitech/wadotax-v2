import { addDays, getToday, toInstant } from "../../lib/dates.js";
import {
  getPreparationTask,
  toWorkday,
} from "../../lib/workflow/appointments.js";

/*
 * Fictional appointments, tasks and guest links. Days are relative to today,
 * and appointments move to the next workday.
 */
const today = getToday();
const tomorrow = toWorkday(addDays(today, 1));
const later = toWorkday(addDays(tomorrow, 1));
const at = (days) => `${addDays(today, days)}T15:00:00Z`;

const booked = [
  [1041, 3226, "maya", tomorrow, "09:00", "phone"],
  [1040, 3203, "daniel", tomorrow, "11:30", "office"],
  [1036, 3212, "aman", toWorkday(today), "16:30", "phone"],
  [1034, 3208, "maya", later, "10:00", "office"],
  [1039, 3204, "daniel", later, "14:00", "office"],
].map(([customer, engagement, owner, date, time, kind], index) => ({
  date,
  time,
  record: {
    id: `apt_${index + 1}`,
    customerId: `cus_${customer}`,
    engagementId: `eng_${engagement}`,
    assignedTo: `usr_${owner}`,
    kind,
    startsAt: toInstant(date, time),
    status: "booked",
    confirmedAt: null,
    history: [
      { event: "booked", detail: null, at: at(-3), actorId: "usr_aman" },
    ],
    version: 1,
  },
}));
export const appointments = booked.map(({ record }) => record);

const task = (values, index) => ({
  id: `fol_${index + 1}`,
  priority: "normal",
  remind: true,
  status: "open",
  completedAt: null,
  version: 1,
  ...values,
});
const manual = [
  [1041, 3207, "Confirm the new address", 1, "nora"],
  [1037, 3201, "Check the CRA response deadline", 0, "maya", "urgent"],
  [1034, 3208, "Confirm the rent receipts", -1, "daniel", "urgent"],
  [1024, 3219, "Ask about the November bank statement", 2, "maya"],
].map(([customer, engagement, text, days, owner, priority = "normal"]) => ({
  customerId: `cus_${customer}`,
  engagementId: `eng_${engagement}`,
  task: text,
  dueOn: addDays(today, days),
  assignedTo: `usr_${owner}`,
  priority,
}));
export const followUps = [
  ...manual,
  {
    customerId: "cus_1038",
    engagementId: "eng_3206",
    task: "Confirm the form type",
    dueOn: addDays(today, -1),
    assignedTo: "usr_aman",
    status: "done",
    completedAt: at(-1),
  },
  ...booked.map(({ date, time, record }) => ({
    customerId: record.customerId,
    engagementId: record.engagementId,
    appointmentId: record.id,
    task: getPreparationTask({ kind: record.kind, time }),
    dueOn: date,
    assignedTo: record.assignedTo,
  })),
].map(task);

// What the team has already read. Anything newer from the customer is unread.
export const conversationReads = [
  { customerId: "cus_1042", readAt: `${today}T23:59:59Z` },
  { customerId: "cus_1034", readAt: at(-2) },
];

// The secrets are only samples. Real ones are random, and kept as a hash.
const link = (number, scope, requirementKey, values) => ({
  id: `gst_${number}`,
  engagementId: "eng_3203",
  scope,
  requirementKey,
  token: `sample-${scope}`,
  createdBy: "usr_daniel",
  createdAt: at(-2),
  expiresAt: at(5),
  revokedAt: null,
  version: 1,
  ...values,
});
export const guestLinks = [
  link(3, "upload", "sales_records"),
  link(2, "status", null),
  link(1, "upload", "sales_records", {
    token: "sample-expired",
    createdAt: at(-12),
    expiresAt: at(-5),
  }),
];
