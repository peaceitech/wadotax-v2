import { periodServices } from "../../lib/constants.js";
import { addDays, getToday } from "../../lib/dates.js";
import { createEngagement } from "../records.js";
import { customers } from "./customers.js";

/*
 * Fictional work. Deadlines are set relative to today, so that the dashboard
 * always has overdue, current and later work.
 *
 * `goal` only describes a row. The mock server does not read it: it calculates
 * the status from the intake and documents that are built for the goal.
 */
const today = getToday();
const [maya, daniel, nora, aman] = ["maya", "daniel", "nora", "aman"];
const period = (periodStart, periodEnd) => ({ periodStart, periodEnd });
const y2025 = { taxYear: 2025 };
const quarter = period("2026-07-01", "2026-09-30");
const november = period("2026-11-01", "2026-11-30");
const urgent = { priority: "urgent" };

// Customer, service, goal, owner, days until due, days open, other values.
const open = [
  [1037, "cra_letter", "missing", maya, -1, 9, urgent],
  [1042, "personal_t1", "intake", maya, 0, 4, y2025],
  [1040, "gst_hst", "missing", daniel, 0, 5, quarter],
  [
    1039,
    "corporate_t2",
    "review",
    nora,
    0,
    9,
    period("2025-07-01", "2026-06-30"),
  ],
  [1035, "bookkeeping", "ready", maya, 0, 8, november],
  [1038, "personal_t1", "inquiry", maya, 0, 1, y2025],
  [1041, "personal_t1", "review", nora, 1, 6, y2025],
  [1034, "personal_t1", "missing", daniel, 1, 3, y2025],
  [1032, "cra_letter", "intake", daniel, 0, 6, urgent],
  [1031, "personal_t1", "inquiry", maya, 1, 1, y2025],
  [1030, "form", "inquiry", maya, 2, 0],
  [1036, "personal_t1", "review", nora, 1, 7, y2025],
  [1033, "bookkeeping", "in_progress", aman, 3, 6, november],
  [1029, "personal_t1", "awaiting_reply", maya, 1, 11, y2025],
  [1028, "gst_hst", "review", nora, 2, 12],
  [
    1027,
    "corporate_t2",
    "in_progress",
    daniel,
    4,
    23,
    period("2025-10-01", "2026-09-30"),
  ],
  [1026, "cra_letter", "missing", aman, 1, 8, urgent],
  [1025, "personal_t1", "inquiry", maya, 0, 1, y2025],
  [1024, "bookkeeping", "missing", maya, 3, 13, november],
  [1023, "personal_t1", "in_progress", aman, 4, 12, y2025],
  [1022, "personal_t1", "hold", maya, 2, 9, y2025],
  [1021, "gst_hst", "review", nora, 2, 10, quarter],
  [1020, "form", "ready", maya, 3, 5],
  [1019, "personal_t1", "inquiry", maya, 2, 0, y2025],
  [1042, "gst_hst", "in_progress", daniel, 4, 19, quarter],
  [1041, "gst_hst", "ready", aman, 2, 4, quarter],
  [1039, "gst_hst", "awaiting_reply", aman, 1, 39, quarter],
  [1034, "form", "intake", maya, 2, 2],
  [1029, "bookkeeping", "review", nora, 2, 15, november],
];

// Earlier work. It gives customers a history and is not in the work queue.
const closed = [
  [1042, "personal_t1", "2026-04-20", { taxYear: 2024 }],
  [1041, "personal_t1", "2026-04-22", { taxYear: 2024 }],
  [
    1039,
    "corporate_t2",
    "2025-11-27",
    { taxYear: 2025, ...period("2024-07-01", "2025-06-30") },
  ],
  [1039, "gst_hst", "2026-07-24", period("2026-04-01", "2026-06-30")],
  [1035, "bookkeeping", "2026-11-12", period("2026-10-01", "2026-10-31")],
  [1042, "personal_t1", "2024-04-18", { taxYear: 2023 }],
  [1042, "personal_t1", "2023-04-20", { taxYear: 2022 }],
];

// A company's own organization, for the services that belong to a company.
const companies = { 1039: "org_027", 1027: "org_031" };
const organizationOf = (customer, service) =>
  (periodServices.includes(service) && companies[customer]) || null;

const firstChannels = Object.fromEntries(
  customers.map(({ id, firstChannel }) => [id, firstChannel]),
);
const stages = ["inquiry", "in_progress", "awaiting_reply"];
const openEngagements = open.map(
  ([customer, service, goal, owner, due, daysOpen, values], index) =>
    createEngagement(3201 + index, `cus_${customer}`, service, {
      organizationId: organizationOf(customer, service),
      intakeChannel: firstChannels[`cus_${customer}`],
      // Opening dates are fictional, relative to the practice calendar.
      openedAt: addDays(today, -daysOpen) + "T15:00:00Z",
      assignedTo: `usr_${owner}`,
      dueOn: addDays(today, due),
      stage: stages.includes(goal) ? goal : "open",
      onHold: goal === "hold",
      ...values,
    }),
);

export const engagements = [
  ...openEngagements,
  ...closed.map(([customer, service, date, values], index) =>
    createEngagement(3101 + index, `cus_${customer}`, service, {
      organizationId: organizationOf(customer, service),
      openedAt: addDays(date, -21) + "T15:00:00Z",
      closedAt: `${date}T15:00:00Z`,
      ...values,
    }),
  ),
];

const notStarted = {
  submission: { state: "draft", step: "details", answers: {} },
};
const detailsFor = {
  inquiry: notStarted,
  intake: notStarted,
  missing: {},
  review: {
    documents: {
      t4_slips: "received",
      account_summary: "received",
      financial_statements: "received",
      bank_statements: "received",
    },
  },
};
export const details = {
  ...Object.fromEntries(
    openEngagements.map(({ id }, index) => [
      id,
      detailsFor[open[index][2]] ?? { documents: "accepted" },
    ]),
  ),
  // Half finished, and one file arrived before the rest of the intake.
  eng_3202: {
    submission: {
      state: "draft",
      step: "activity",
      savedAt: `${addDays(today, -1)}T15:20:00Z`,
      savedBy: { actorType: "staff", actorId: "usr_maya" },
      answers: {
        contactCurrent: "yes",
        addressCurrent: "yes",
        sinChange: "no_change",
        residence: "ontario",
        maritalStatus: "single",
        maritalChanged: "no",
        dependants: "no",
        incomeSources: ["employment", "investments"],
      },
    },
    documents: { t4_slips: "received" },
  },
  // A T1 with work as a driver, so that it needs every kind of check.
  eng_3220: {
    submission: {
      answers: {
        contactCurrent: "yes",
        identityHelp: "no",
        addressCurrent: "yes",
        sinChange: "no_change",
        movedToCanada: "no",
        residence: "ontario",
        maritalStatus: "single",
        maritalChanged: "no",
        dependants: "no",
        incomeSources: ["employment", "rideshare"],
        vehicle: "yes",
        businessExpenses: "no",
        gstRegistered: "no",
      },
    },
    documents: "accepted",
  },
};
