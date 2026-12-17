// Questions and CRA letters: one thread, one task, and notes that stay inside.
import test from "node:test";
import assert from "node:assert/strict";
import { addDays, getToday } from "../src/lib/dates.js";
import { createMockProvider } from "../src/mocks/provider.js";
import {
  createServices,
  customerOperations,
} from "../src/services/create-services.js";

const COMPANY = "cus_1039"; // Registered.
const SELAM = "cus_1042"; // Served by staff, without an account.
const failsWith = (code, field) => (error) => {
  assert.equal(error.code, code, error.stack);
  if (field) assert.ok(error.fields[field], JSON.stringify(error.fields));
  return true;
};
const ids = ({ id, version }) => ({ id, version });
const question = { kind: "question", subject: "Hours", body: "Are you open?" };
const letter = {
  kind: "cra_letter",
  subject: "A letter about my return",
  body: "I received this today.",
  noticeKind: "review",
  customerDate: addDays(getToday(), 20),
  attach: true,
};
function setup() {
  const provider = createMockProvider({ latency: 0 });
  const staff = createServices(() => provider);
  const { access } = createServices(
    () => provider.customer,
    customerOperations,
  );
  provider.openPortal(COMPANY);
  const tasksOf = async (customerId) =>
    (await staff.followUps.list({ customerId })).items.filter(
      ({ source }) => source === "ticket",
    );
  return { provider, staff, access, tasksOf };
}

test("a question needs no service, and a retry adds nothing", async () => {
  const { staff, access, tasksOf } = setup();
  const options = { idempotencyKey: "ask-once" };
  const made = await access.createTicket(question, options);
  await access.createTicket(question, options);
  assert.equal(made.progress, "waiting");
  const { tickets } = await access.getHome();
  assert.equal(tickets.filter(({ subject }) => subject === "Hours").length, 1);
  const [task, ...others] = await tasksOf(COMPANY);
  assert.equal(others.length, 0);
  assert.equal(task.ticketId, made.id);
  assert.equal(task.mayComplete, false);
  const ticket = await staff.tickets.get({ id: made.id });
  assert.equal(ticket.channel, "website");
  assert.equal(ticket.engagement, null);
});

test("an internal note never reaches the customer's answer", async () => {
  const { staff, access } = setup();
  const { id } = await access.createTicket(question);
  let ticket = await staff.tickets.get({ id });
  ticket = await staff.tickets.addNote({ ...ids(ticket), body: "SECRETNOTE" });
  await staff.tickets.reply({ ...ids(ticket), body: "Yes, until five." });
  const own = await access.getTicket({ id });
  assert.deepEqual(
    own.entries.map(({ from }) => from),
    ["customer", "team"],
  );
  assert.equal(own.progress, "answered");
  const all = JSON.stringify([own, await access.getHome()]);
  for (const hidden of ["SECRETNOTE", "Maya", "usr_", "escalated", "priority"])
    assert.ok(!all.includes(hidden), hidden);
  // The history of the customer holds the number, not the words.
  const history = JSON.stringify(
    await staff.activity.list({ customerId: COMPANY }),
  );
  assert.ok(!history.includes("SECRETNOTE") && !history.includes("until five"));
});

test("a customer reads and answers only their own questions", async () => {
  const { access, provider, staff } = setup();
  const { id } = await access.createTicket(question);
  provider.openPortal("cus_1035");
  await assert.rejects(access.getTicket({ id }), failsWith("not_found"));
  await assert.rejects(
    access.replyToTicket({ id, body: "Hello" }),
    failsWith("not_found"),
  );
  await assert.rejects(
    access.createTicket({ ...question, engagementId: "eng_3204" }),
    failsWith("not_found"),
  );
  assert.ok(!("create" in (access.tickets ?? {})));
  await assert.rejects(
    staff.tickets.create({
      ...question,
      customerId: SELAM,
      channel: "phone",
      engagementId: "eng_3204",
    }),
    failsWith("validation_failed", "engagementId"),
  );
});

test("a letter cannot be closed before its deadline is checked", async () => {
  const { staff, access, provider, tasksOf } = setup();
  const made = await access.createTicket(letter);
  assert.equal(made.deadline, null);
  assert.equal(made.attachments.length, 1);
  let ticket = await staff.tickets.get({ id: made.id });
  // The customer's date is shown as theirs, and never becomes the deadline.
  assert.equal(ticket.notice.customerDate, letter.customerDate);
  assert.equal(ticket.notice.deadline, null);
  assert.equal(ticket.dueOn, getToday());
  assert.equal(ticket.priority, "urgent");
  assert.equal(ticket.attachments[0].status, "unmatched");
  const closing = { disposition: "answered" };
  await assert.rejects(
    staff.tickets.close({ ...ids(ticket), ...closing }),
    failsWith("validation_failed", "disposition"),
  );
  const review = {
    noticeKind: "review",
    period: "2025",
    deadline: addDays(getToday(), 12),
    confirmed: true,
  };
  provider.previewRole("reception");
  await assert.rejects(
    staff.tickets.reviewNotice({ ...ids(ticket), ...review }),
    failsWith("forbidden"),
  );
  provider.previewRole(null);
  ticket = await staff.tickets.reviewNotice({ ...ids(ticket), ...review });
  assert.equal(ticket.dueOn, review.deadline);
  assert.equal(ticket.notice.customerDate, letter.customerDate);
  assert.equal((await tasksOf(COMPANY))[0].dueOn, review.deadline);
  assert.equal(
    (await access.getTicket({ id: made.id })).deadline,
    review.deadline,
  );
  ticket = await staff.tickets.close({ ...ids(ticket), ...closing });
  assert.equal((await tasksOf(COMPANY)).length, 0);
  await assert.rejects(
    access.replyToTicket({ id: made.id, body: "More" }),
    failsWith("conflict"),
  );
  ticket = await staff.tickets.reopen(ids(ticket));
  assert.equal(ticket.dueOn, review.deadline);
  assert.equal((await tasksOf(COMPANY)).length, 1);
});

test("staff record a caller, keep the source and link a service later", async () => {
  const { staff } = setup();
  const { items } = await staff.activity.list({ customerId: SELAM });
  const source = items.find(({ direction }) => direction === "inbound");
  const values = {
    ...question,
    customerId: SELAM,
    channel: "whatsapp",
    activityId: source.id,
  };
  await assert.rejects(
    staff.tickets.create({ ...values, customerId: COMPANY }),
    failsWith("validation_failed", "activityId"),
  );
  let ticket = await staff.tickets.create(values);
  assert.equal(ticket.source.kind, "whatsapp");
  const change = {
    assignedTo: "usr_daniel",
    priority: "urgent",
    engagementId: "eng_3202",
    escalated: true,
  };
  await assert.rejects(
    staff.tickets.close({ ...ids(ticket), disposition: "service_started" }),
    failsWith("validation_failed", "disposition"),
  );
  ticket = await staff.tickets.update({ ...ids(ticket), ...change });
  assert.equal(ticket.engagement.id, "eng_3202");
  assert.equal(ticket.channel, "whatsapp");
  assert.deepEqual(
    ticket.entries.map(({ event, kind }) => event ?? kind),
    ["opened", "message", "assigned", "priority", "linked", "escalated"],
  );
  await assert.rejects(
    staff.tickets.update({
      ...ids(ticket),
      ...change,
      engagementId: "eng_3204",
    }),
    failsWith("validation_failed", "engagementId"),
  );
});

test("a restricted customer gets no reply, and a reviewer sends none", async () => {
  const { staff, provider } = setup();
  const ticket = await staff.tickets.create({
    ...question,
    customerId: "cus_1037",
    channel: "walk_in",
  });
  assert.deepEqual(ticket.reply, { route: null, block: "restricted" });
  await assert.rejects(
    staff.tickets.reply({ ...ids(ticket), body: "Hello" }),
    failsWith("contact_blocked"),
  );
  provider.previewRole("document_reviewer");
  for (const run of [
    () => staff.tickets.reply({ ...ids(ticket), body: "Hello" }),
    () =>
      staff.tickets.create({
        ...question,
        customerId: SELAM,
        channel: "phone",
      }),
    () => staff.tickets.close({ ...ids(ticket), disposition: "answered" }),
  ])
    await assert.rejects(run(), failsWith("forbidden"));
});

test("a sample file stays with its customer, and a SIN is refused", async () => {
  const { staff, access } = setup();
  const made = await access.createTicket(letter);
  const { attachments } = await staff.tickets.get({ id: made.id });
  const file = await staff.documents.get({ id: attachments[0].id });
  assert.equal(file.ticket.customer.id, COMPANY);
  await assert.rejects(
    staff.documents.match({
      ...ids(file),
      engagementId: "eng_3202",
      requirementKey: "t4_slips",
      confirmed: true,
    }),
    failsWith("validation_failed", "engagementId"),
  );
  const numbers = Array(9).fill("1").join(" ");
  await assert.rejects(
    access.createTicket({ ...question, body: `My number is ${numbers}` }),
    failsWith("validation_failed", "body"),
  );
});
