// The inbox, tasks, appointments, guest links and the portal, on one set of
// records.
import test from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  getToday,
  toInstant,
  getLocalTime,
} from "../src/lib/dates.js";
import { toWorkday } from "../src/lib/workflow/appointments.js";
import { getCustomerProgress } from "../src/lib/workflow/customer-access.js";
import { createMockProvider } from "../src/mocks/provider.js";
import {
  createServices,
  customerOperations,
} from "../src/services/create-services.js";

const SELAM = "cus_1042"; // Staff-assisted
const CASE = "eng_3202";
const ELIAS = "cus_1037"; // Contact restricted
const MERON = "cus_1028"; // Registered, with files missing
const MERON_CASE = "eng_3215";
const today = getToday();
// Far enough ahead to be free of the sample appointments.
const DAY = toWorkday(addDays(today, 14));
const NEXT = toWorkday(addDays(DAY, 1));

const failsWith =
  (code, ...fields) =>
  (error) => {
    assert.equal(error.code, code, error.stack);
    if (fields.length) assert.deepEqual(Object.keys(error.fields), fields);
    return true;
  };
function setup() {
  const provider = createMockProvider({ latency: 0 });
  const staff = createServices(() => provider);
  const customer = createServices(() => provider.customer, customerOperations);
  const book = (values, options) =>
    staff.appointments.create(
      {
        customerId: SELAM,
        engagementId: CASE,
        assignedTo: "usr_maya",
        kind: "office",
        date: DAY,
        time: "10:00",
        ...values,
      },
      options,
    );
  const tasksOf = async (customerId, view = "open") =>
    (await staff.followUps.list({ customerId, view })).items;
  return { provider, ...staff, customer, book, tasksOf };
}
const ids = ({ id, version }) => ({ id, version });

/* Dates */

test("a Toronto time is the same moment in winter, summer and at a change", () => {
  assert.equal(toInstant("2026-12-18", "10:00"), "2026-12-18T15:00:00.000Z");
  assert.equal(toInstant("2026-07-02", "10:00"), "2026-07-02T14:00:00.000Z");
  assert.equal(toInstant("2027-03-15", "09:00"), "2027-03-15T13:00:00.000Z");
  assert.equal(getLocalTime(new Date("2026-12-18T04:30:00Z")), "23:30");
  assert.equal(getToday(new Date("2026-12-18T04:30:00Z")), "2026-12-17");
});

/* Inbox */

test("the inbox searches by case and counts what was not read", async () => {
  const { conversations } = setup();
  const { items, counts } = await conversations.list();
  assert.equal(counts.all, items.length);
  assert.equal(items[0].customer.id, SELAM);
  assert.equal(items[0].unread, 0);
  const waiting = await conversations.list({ unread: true });
  assert.equal(waiting.items.length, counts.unread);
  const found = await conversations.list({ search: "E-3203" });
  assert.deepEqual(
    found.items.map(({ customer }) => customer.id),
    ["cus_1040"],
  );
  // Lists never hold a phone number or an email address.
  assert.doesNotMatch(JSON.stringify(items), /@example|555-01/);
});

test("reading stops at what was on screen and at one customer", async () => {
  const { conversations, activity, provider } = setup();
  const customerId = "cus_1041";
  const { items } = await activity.list({ customerId, kinds: ["sms"] });
  await assert.rejects(
    conversations.markRead({ customerId: SELAM, activityId: items[0].id }),
    failsWith("not_found"),
  );
  provider.previewRole("document_reviewer");
  await assert.rejects(
    conversations.markRead({ customerId, activityId: items[0].id }),
    failsWith("forbidden"),
  );
  provider.previewRole(null);
  const read = { customerId, activityId: items[0].id };
  assert.deepEqual(await conversations.markRead(read), { unread: 0 });
  assert.equal((await conversations.get({ customerId })).unread, 0);
});

test("a restricted customer gets private notes and nothing else", async () => {
  const { conversations, communications, notes, guestLinks, book } = setup();
  const { channels } = await conversations.get({ customerId: ELIAS });
  assert.ok(channels.every(({ block }) => block === "restricted"));
  for (const channel of ["phone", "email", "whatsapp", "sms"])
    await assert.rejects(
      communications.create({
        customerId: ELIAS,
        channel,
        subject: "Hello",
        body: "Hello",
      }),
      failsWith("contact_blocked"),
    );
  const work = { customerId: ELIAS, engagementId: "eng_3201" };
  await assert.rejects(
    book({ ...work, kind: "phone" }),
    failsWith("contact_blocked"),
  );
  await assert.rejects(
    guestLinks.create({ engagementId: "eng_3201", scope: "status" }),
    failsWith("contact_blocked"),
  );
  // Coming to the office is their own choice, and a note reaches nobody.
  assert.equal((await book(work)).status, "booked");
  const note = await notes.create({ ...work, body: "Ask a supervisor" });
  assert.equal(note.direction, null);
  assert.equal(note.delivery, null);
});

test("old WhatsApp conversations take a template and no free text", async () => {
  const { conversations, communications } = setup();
  const whatsapp = async (customerId) =>
    (await conversations.get({ customerId })).channels.find(
      ({ channel }) => channel === "whatsapp",
    );
  assert.equal((await whatsapp(SELAM)).templates, null);
  const customerId = "cus_1034";
  const { templates, destination } = await whatsapp(customerId);
  assert.match(destination, /^•••-•••-01\d\d$/);
  const message = { customerId, channel: "whatsapp" };
  await assert.rejects(
    communications.create({ ...message, body: "Free text" }),
    failsWith("validation_failed", "body"),
  );
  await assert.rejects(
    communications.create({ ...message, templateKey: "unknown" }),
    failsWith("validation_failed", "body"),
  );
  const sent = await communications.create({
    ...message,
    body: "Changed words",
    templateKey: templates[0].key,
  });
  assert.equal(sent.body, templates[0].body);
  assert.equal(sent.delivery, "not_sent");
});

test("a failed message can be sent again without a second copy", async () => {
  const settings = { latency: 0 };
  const provider = createMockProvider(settings);
  const { communications, activity } = createServices(() => provider);
  const message = { customerId: SELAM, channel: "whatsapp", body: "Once" };
  const options = { idempotencyKey: "same" };
  settings.failures = { "communications.create": "network_error" };
  await assert.rejects(
    communications.create(message, options),
    failsWith("network_error"),
  );
  settings.failures = {};
  const first = await communications.create(message, options);
  assert.equal((await communications.create(message, options)).id, first.id);
  const { items } = await activity.list({ customerId: SELAM });
  assert.equal(items.filter(({ body }) => body === "Once").length, 1);
});

/* Tasks */

test("tasks are created, changed, completed and reopened", async () => {
  const { followUps, provider } = setup();
  const task = await followUps.create({
    customerId: SELAM,
    engagementId: CASE,
    task: "Ask about the slip",
    dueOn: today,
    assignedTo: "usr_daniel",
    priority: "urgent",
  });
  assert.equal(task.source, "manual");
  assert.equal(task.ownerName, "Daniel K.");
  const moved = await followUps.update({ ...ids(task), dueOn: NEXT });
  await assert.rejects(
    followUps.update({ ...ids(task), remind: false }),
    failsWith("stale_record"),
  );
  await assert.rejects(
    followUps.update({ ...ids(moved), dueOn: addDays(today, -1) }),
    failsWith("validation_failed", "dueOn"),
  );
  const done = await followUps.complete(moved);
  await assert.rejects(
    followUps.update({ ...ids(done), remind: false }),
    failsWith("conflict"),
  );
  assert.equal((await followUps.reopen(ids(done))).status, "open");
  provider.previewRole("document_reviewer");
  assert.ok((await followUps.list()).items.length);
});

test("task lists and reminders follow the date and the owner", async () => {
  const { followUps } = setup();
  const { viewCounts } = await followUps.list();
  for (const view of ["open", "today", "overdue", "done", "reminders"])
    assert.equal(
      (await followUps.list({ view })).totalCount,
      viewCounts[view],
      view,
    );
  const [late] = (await followUps.list({ view: "overdue" })).items;
  const quiet = await followUps.update({ ...ids(late), remind: false });
  const after = await followUps.list({ view: "reminders" });
  assert.equal(after.totalCount, viewCounts.reminders - 1);
  assert.ok(!after.items.some(({ id }) => id === quiet.id));
  const mine = await followUps.list({ ownerId: "usr_maya" });
  assert.ok(mine.items.every(({ assignedTo }) => assignedTo === "usr_maya"));
});

test("a flag of the preparation is one shared task", async () => {
  const { preparations, followUps, tasksOf } = setup();
  const engagementId = "eng_3220";
  const customerId = "cus_1023";
  const decide = async (values) => {
    const { version, checks } = await preparations.get({ engagementId });
    const { stamp } = checks.find(({ key }) => key === "income").evidence;
    return preparations.decide({
      engagementId,
      version,
      checkKey: "income",
      stamp,
      ...values,
    });
  };
  const flag = {
    decision: "correction",
    reason: "mismatch",
    assignedTo: "usr_daniel",
    dueOn: today,
  };
  await decide(flag);
  await decide({ ...flag, decision: "follow_up", reason: "missing_support" });
  // The second flag replaces the first one.
  const [task, ...others] = await tasksOf(customerId);
  assert.equal(others.length, 0);
  assert.equal(task.source, "preparation");
  assert.equal(task.checkKey, "income");
  await assert.rejects(
    followUps.update({ ...ids(task), task: "Another name" }),
    failsWith("validation_failed", "task"),
  );
  const moved = await followUps.update({
    ...ids(task),
    assignedTo: "usr_maya",
  });
  // Ticking it off does not confirm the check, so it can come back.
  const done = await followUps.complete(moved);
  assert.equal(done.mayReopen, true);
  await followUps.reopen(ids(done));
  await decide({ decision: "confirmed", resolution: "Corrected" });
  assert.equal((await tasksOf(customerId)).length, 0);
  const finished = (await tasksOf(customerId, "done")).find(
    ({ id }) => id === task.id,
  );
  assert.equal(finished.mayReopen, false);
  await assert.rejects(followUps.reopen(ids(finished)), failsWith("conflict"));
});

test("files of one item share one review task until they are reviewed", async () => {
  const { documents, followUps, tasksOf } = setup();
  const customerId = "cus_1034";
  const item = { engagementId: "eng_3208", requirementKey: "t4_slips" };
  const reviews = async (view) =>
    (await tasksOf(customerId, view)).filter(
      ({ source }) => source === "document",
    );
  const first = await documents.receive({ ...item, source: "email" });
  const second = await documents.receive({ ...item, source: "whatsapp" });
  const [task, ...others] = await reviews();
  assert.equal(others.length, 0);
  assert.equal(task.assignedTo, "usr_daniel");
  assert.equal(task.mayComplete, false);
  await assert.rejects(followUps.complete(task), failsWith("conflict"));
  await documents.reject({ ...ids(first), reason: "unreadable" });
  assert.equal((await reviews()).length, 1);
  const verified = await documents.verify({ ...ids(second), confirmed: true });
  assert.equal((await reviews()).length, 0);
  await documents.reopen(ids(verified));
  assert.equal((await reviews()).length, 1);
});

/* Appointments */

test("booking checks the day, the time, the person and the customer", async () => {
  const { book, appointments } = setup();
  const saturday = [0, 1, 2, 3, 4, 5, 6]
    .map((days) => addDays(DAY, days))
    .find((date) => toWorkday(date) !== date);
  await assert.rejects(
    book({ date: saturday }),
    failsWith("validation_failed", "date"),
  );
  for (const values of [{ time: "08:30" }, { time: "17:00" }])
    await assert.rejects(book(values), failsWith("validation_failed", "time"));
  await assert.rejects(
    book({ date: toWorkday(addDays(today, -7)) }),
    failsWith("validation_failed", "time"),
  );
  await assert.rejects(
    book({ engagementId: "eng_3203" }),
    failsWith("validation_failed", "engagementId"),
  );
  await book();
  // The same person twice, and the same customer with someone else.
  await assert.rejects(
    book({ customerId: "cus_1036", engagementId: null }),
    failsWith("conflict", "time"),
  );
  await assert.rejects(
    book({ assignedTo: "usr_daniel" }),
    failsWith("conflict", "time"),
  );
  const { times } = await appointments.getDay({
    date: DAY,
    assignedTo: "usr_daniel",
    customerId: SELAM,
  });
  assert.equal(
    times.find(({ time }) => time === "10:00").reason,
    "customer_busy",
  );
  assert.equal(times.find(({ time }) => time === "10:30").reason, null);
});

test("a repeated booking is one appointment with one task", async () => {
  const { book, tasksOf } = setup();
  const options = { idempotencyKey: "same" };
  const first = await book({}, options);
  assert.equal((await book({}, options)).id, first.id);
  const linked = (await tasksOf(SELAM)).filter(
    ({ appointmentId }) => appointmentId === first.id,
  );
  assert.equal(linked.length, 1);
  assert.equal(linked[0].task, "Prepare for office visit · 10:00");
  assert.equal(linked[0].dueOn, DAY);
  assert.equal(linked[0].mayEdit, false);
});

test("moving twice keeps one task, and preparing is not the visit", async () => {
  const { book, appointments, followUps, tasksOf } = setup();
  const booked = await book();
  const linked = async (view) =>
    (await tasksOf(SELAM, view)).filter(
      ({ appointmentId }) => appointmentId === booked.id,
    );
  const move = (record, values) =>
    appointments.move({
      ...ids(record),
      date: NEXT,
      time: "11:00",
      kind: "office",
      assignedTo: "usr_daniel",
      ...values,
    });
  const [task] = await linked();
  await followUps.complete(task);
  assert.equal((await appointments.get(booked)).status, "booked");
  const once = await move(booked);
  await assert.rejects(move(booked), failsWith("stale_record"));
  // New details mean preparing again, on the same task.
  let [open, ...others] = await linked();
  assert.equal(others.length, 0);
  assert.equal(open.id, task.id);
  assert.equal(open.assignedTo, "usr_daniel");
  const twice = await move(once, { time: "14:30", kind: "phone" });
  [open, ...others] = await linked();
  assert.equal(others.length, 0);
  assert.equal(open.task, "Prepare for call · 14:30");
  assert.deepEqual(
    twice.history.map(({ event }) => event),
    ["booked", "moved", "moved"],
  );
  // The first time is free again.
  await book();
  await assert.rejects(
    appointments.complete(ids(twice)),
    failsWith("conflict"),
  );
});

test("cancelling ends its own task and reminder, and nothing else", async () => {
  const { book, appointments, followUps, tasksOf, activity } = setup();
  const other = await followUps.create({
    customerId: SELAM,
    engagementId: CASE,
    task: "Unrelated",
    dueOn: today,
  });
  const booked = await book();
  const before = (await followUps.list()).viewCounts;
  const cancelled = await appointments.cancel(ids(booked));
  assert.equal(cancelled.status, "cancelled");
  const open = await tasksOf(SELAM);
  assert.ok(open.some(({ id }) => id === other.id));
  assert.ok(!open.some(({ appointmentId }) => appointmentId === booked.id));
  // It was not done, so it is not listed as done.
  const after = (await followUps.list()).viewCounts;
  assert.equal(after.open, before.open - 1);
  assert.equal(after.done, before.done);
  await assert.rejects(
    appointments.cancel(ids(cancelled)),
    failsWith("conflict"),
  );
  const history = await appointments.list({
    customerId: SELAM,
    view: "history",
  });
  assert.equal(history.items.length, 1);
  const { items } = await activity.list({ customerId: SELAM });
  assert.equal(items[0].kind, "appointment_cancelled");
});

test("only some roles may book, invite guests or decide", async () => {
  const { provider, book, guestLinks } = setup();
  provider.previewRole("document_reviewer");
  await assert.rejects(book(), failsWith("forbidden"));
  await assert.rejects(
    guestLinks.create({ engagementId: CASE, scope: "status" }),
    failsWith("forbidden"),
  );
  provider.previewRole("reception");
  assert.equal((await book()).status, "booked");
});

/* Guests */

test("an upload link takes one item and opens nothing else", async () => {
  const { guestLinks, customer, documents, tasksOf, customers } = setup();
  const { access } = customer;
  const { token } = await guestLinks.create({
    engagementId: CASE,
    scope: "upload",
    requirementKey: "investment_slips",
  });
  const opened = await access.openLink({ token });
  assert.deepEqual(Object.keys(opened).toSorted(), [
    "item",
    "periodEnd",
    "periodStart",
    "scope",
    "service",
    "taxYear",
    "used",
  ]);
  for (const refused of [
    access.getHome(),
    customer.intake.get({ engagementId: CASE }),
    customer.documentRequirements.list({ engagementId: CASE }),
  ])
    await assert.rejects(refused, failsWith("unauthenticated"));
  // The link names the case. A guest cannot name another one.
  await assert.rejects(
    access.uploadToLink({ engagementId: "eng_3203" }),
    failsWith("validation_failed"),
  );
  const options = { idempotencyKey: "same" };
  const sent = await access.uploadToLink({}, options);
  assert.deepEqual(await access.uploadToLink({}, options), sent);
  await assert.rejects(access.uploadToLink({}), failsWith("conflict"));
  assert.equal((await access.getLink()).item.status, "received");
  const { items } = await documents.list({ engagementId: CASE });
  const [file, ...more] = items.filter(
    ({ requirementKey }) => requirementKey === "investment_slips",
  );
  assert.equal(more.length, 0);
  assert.equal(file.source, "guest");
  assert.equal(file.status, "to_review");
  const reviews = (await tasksOf(SELAM)).filter(
    ({ source }) => source === "document",
  );
  assert.equal(reviews.length, 1);
  // Helping a customer never changes how they work with us.
  assert.equal(
    (await customers.get({ id: SELAM })).accessMode,
    "staff_assisted",
  );
});

test("expired, revoked and unknown links all look the same", async () => {
  const { guestLinks, customer } = setup();
  const { access } = customer;
  const refuse = (promise) =>
    assert.rejects(promise, failsWith("guest_link_expired"));
  await refuse(access.getLink());
  await refuse(access.openLink({ token: "sample-expired" }));
  await refuse(access.openLink({ token: "unknown" }));
  const link = await guestLinks.create({ engagementId: CASE, scope: "status" });
  await access.openLink({ token: link.token });
  await guestLinks.revoke(ids(link));
  // An open session stops too.
  await refuse(access.getLink());
  const { items } = await guestLinks.list({ engagementId: CASE });
  assert.equal(items[0].state, "revoked");
  assert.equal("token" in items[0], false);
});

test("a status link shows progress and never uploads", async () => {
  const { guestLinks, customer } = setup();
  const { token } = await guestLinks.create({
    engagementId: CASE,
    scope: "status",
  });
  const status = await customer.access.openLink({ token });
  assert.deepEqual(status.progress, {
    step: "intake",
    status: "needs_information",
  });
  assert.doesNotMatch(JSON.stringify(status), /Selam|slip|usr_|eng_/);
  await assert.rejects(
    customer.access.uploadToLink({}),
    failsWith("forbidden"),
  );
});

/* Portal */

test("the portal shows one customer their own work and no staff details", async () => {
  const { provider, customer, notes, followUps, book, invoices } = setup();
  const { access } = customer;
  await assert.rejects(access.getHome(), failsWith("unauthenticated"));
  provider.openPortal(SELAM);
  await assert.rejects(access.getHome(), failsWith("forbidden"));
  const entry = { customerId: MERON, engagementId: MERON_CASE };
  await notes.create({ ...entry, body: "PRIVATE words" });
  await followUps.create({ ...entry, task: "PRIVATE task", dueOn: today });
  await book(entry);
  const draft = (await invoices.list({ customerId: MERON })).items[0];
  provider.openPortal(MERON);
  const home = await access.getHome();
  assert.equal(home.services[0].id, MERON_CASE);
  assert.equal(home.actions[0].kind, "upload");
  assert.equal(home.appointments[0].time, "10:00");
  assert.equal(draft.status, "draft");
  assert.deepEqual(home.invoices, []);
  assert.doesNotMatch(
    JSON.stringify(home),
    /PRIVATE|usr_|Maya|Nora|accepted|to_review/,
  );
  for (const refused of [
    access.uploadToCase({ engagementId: CASE, requirementKey: "t4_slips" }),
    customer.intake.get({ engagementId: CASE }),
    customer.documentRequirements.list({ engagementId: "eng_3204" }),
  ])
    await assert.rejects(refused, failsWith("not_found"));
});

test("one story: book, upload as the customer, move, cancel", async () => {
  const { provider, customer, book, appointments, tasksOf } = setup();
  const { access } = customer;
  const booked = await book({ customerId: MERON, engagementId: MERON_CASE });
  provider.openPortal(MERON);
  const [nextAction] = (await access.getHome()).actions;
  await access.uploadToCase({
    engagementId: nextAction.serviceId,
    requirementKey: nextAction.document.key,
  });
  const sources = async () =>
    (await tasksOf(MERON)).map(({ source }) => source).toSorted();
  assert.deepEqual(await sources(), ["appointment", "document"]);
  const moved = await appointments.move({
    ...ids(booked),
    date: NEXT,
    time: "15:00",
    kind: "office",
    assignedTo: "usr_maya",
  });
  assert.equal((await access.getHome()).appointments[0].date, NEXT);
  await appointments.cancel(ids(moved));
  assert.deepEqual((await access.getHome()).appointments, []);
  assert.deepEqual(await sources(), ["document"]);
});

test("progress uses the customer's words for every stage", () => {
  const at = (status, values) =>
    getCustomerProgress({
      closedAt: null,
      status,
      intake: { state: "submitted" },
      preparation: { state: "preparing" },
      ...values,
    }).status;
  assert.equal(at("follow_up"), "checking_information");
  assert.equal(at("missing_documents"), "needs_documents");
  assert.equal(at("in_progress"), "preparing");
  assert.equal(
    at("in_progress", { preparation: { state: "awaiting_authorization" } }),
    "needs_approval",
  );
  // Nothing to ask for while the filing requirement is open.
  assert.equal(
    at("in_progress", {
      preparation: { state: "awaiting_authorization", filingGap: "no_form" },
    }),
    "reviewed",
  );
  assert.equal(at("ready", { closedAt: today }), "completed");
});
