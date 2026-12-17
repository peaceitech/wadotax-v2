// Deadlines, lists of work and the rules for telling engagements apart.
import test from "node:test";
import assert from "node:assert/strict";
import { engagementStatuses } from "../src/lib/constants.js";
import {
  addDays,
  formatDate,
  getDueWindow,
  getToday,
} from "../src/lib/dates.js";
import { nextActionHelp, nextActionLabels } from "../src/lib/labels.js";
import {
  findDuplicate,
  getStageAction,
  isServiceFor,
} from "../src/lib/workflow/engagements.js";
import {
  getNextAction,
  isInView,
  sortWork,
} from "../src/lib/workflow/work-queue.js";

const context = { today: "2026-12-16", userId: "usr_me" };
const item = (id, values) => ({
  id,
  service: "personal_t1",
  status: "intake",
  priority: "normal",
  assignedTo: "usr_me",
  owner: { displayName: "Maya Bekele" },
  customer: { displayName: "Example" },
  dueOn: context.today,
  ...values,
});
const ids = (items) => items.map(({ id }) => id).join("");

test("today is the date in Toronto", () => {
  assert.equal(getToday(new Date("2026-12-17T04:59:00Z")), "2026-12-16");
  assert.equal(getToday(new Date("2026-12-17T05:01:00Z")), "2026-12-17");
});

test("dates cross months, years and clock changes", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-07", 2), "2026-03-09");
  assert.match(formatDate("2026-12-16"), /Dec\.? 16/);
});

test("a deadline falls in one window", () => {
  const windowOf = (days) =>
    getDueWindow(addDays(context.today, days), context.today);
  assert.deepEqual([-3, -1, 0, 1, 2, 40].map(windowOf), [
    "overdue",
    "overdue",
    "today",
    "tomorrow",
    "later",
    "later",
  ]);
  assert.equal(getDueWindow(null, context.today), null);
});

test("urgent work comes first, then the earliest deadline", () => {
  const work = [
    item("a", { dueOn: null }),
    item("b", { dueOn: "2026-12-18" }),
    item("c", { dueOn: "2026-12-15" }),
    item("d", { dueOn: "2026-12-20", priority: "urgent" }),
    item("e", { dueOn: "2026-12-15" }),
  ];
  assert.equal(ids(sortWork(work)), "dceba");
  assert.equal(ids(sortWork(work, { sort: "due" })), "cebda");
  assert.equal(
    ids(sortWork(work, { sort: "due", direction: "desc" })),
    "adbce",
  );
});

test("alerts are urgent or overdue work", () => {
  const alert = (values) => isInView("alerts", item("a", values), context);
  assert.ok(alert({ priority: "urgent", dueOn: null }));
  assert.ok(alert({ dueOn: "2026-12-15" }));
  assert.ok(!alert({}));
});

test("every status leads to a next action", () => {
  const codes = [
    ...engagementStatuses.map((status) => getNextAction(item("a", { status }))),
    getNextAction(item("a", { service: "cra_letter", priority: "urgent" })),
  ];
  for (const code of codes) {
    assert.ok(nextActionLabels[code], code);
    assert.ok(nextActionHelp[code], code);
  }
  assert.equal(getStageAction("inquiry").stage, "open");
  assert.equal(getStageAction("missing_documents"), null);
});

test("services repeat by year, by period or freely", () => {
  const q3 = { periodStart: "2026-07-01", periodEnd: "2026-09-30" };
  const q4 = { periodStart: "2026-10-01", periodEnd: "2026-12-31" };
  const none = { periodStart: null, periodEnd: null };
  const history = [
    { id: "1", service: "personal_t1", taxYear: 2025, ...none },
    { id: "2", service: "gst_hst", taxYear: 2026, ...q3 },
    { id: "3", service: "gst_hst", taxYear: 2026, ...none },
    { id: "4", service: "cra_letter", taxYear: 2026, ...none },
  ];
  const match = (service, taxYear, period, id) =>
    findDuplicate(history, { id, service, taxYear, ...period })?.id;
  assert.equal(match("personal_t1", 2025, none), "1");
  assert.equal(match("personal_t1", 2024, none), undefined);
  assert.equal(match("gst_hst", 2026, q3), "2");
  assert.equal(match("gst_hst", 2026, q3, "2"), undefined);
  assert.equal(match("gst_hst", 2026, q4), undefined);
  assert.equal(match("gst_hst", 2026, none), undefined);
  assert.equal(match("cra_letter", 2026, none), undefined);
});

test("T1 is for individuals and T2 for corporations", () => {
  assert.ok(isServiceFor("personal_t1", "individual"));
  assert.ok(!isServiceFor("personal_t1", "corporation"));
  assert.ok(!isServiceFor("corporate_t2", "individual"));
  assert.ok(isServiceFor("gst_hst", "individual"));
  assert.ok(isServiceFor("gst_hst", "corporation"));
});
