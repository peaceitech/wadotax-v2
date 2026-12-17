// What a customer has to do: one rule for the portal and Customer 360.
import test from "node:test";
import assert from "node:assert/strict";
import { addDays, getToday } from "../src/lib/dates.js";
import { toWorkday } from "../src/lib/workflow/appointments.js";
import { tables } from "../src/mocks/data/index.js";
import { createMockProvider } from "../src/mocks/provider.js";
import {
  createServices,
  customerOperations,
} from "../src/services/create-services.js";

const COMPANY = "cus_1039"; // Registered, with two open services.
const T2 = "eng_3204"; // Three documents missing.
const GST = "eng_3227"; // Waiting for a reply.
const AMAN = "cus_1035"; // Registered, somebody else.
const LEDGER = { engagementId: T2, requirementKey: "general_ledger" };
const LEDGER_ID = `upload:${T2}:general_ledger`;

const failsWith = (code) => (error) => {
  assert.equal(error.code, code, error.stack);
  return true;
};
function setup(data) {
  const provider = createMockProvider({ latency: 0 }, data);
  const staff = createServices(() => provider);
  const customer = createServices(() => provider.customer, customerOperations);
  provider.openPortal(COMPANY);
  const home = () => customer.access.getHome();
  const action = async (id) =>
    (await home()).actions.find((item) => item.id === id);
  return { provider, staff, access: customer.access, home, action };
}
const ids = ({ id, version }) => ({ id, version });
const check = (file) => ({ ...ids(file), confirmed: true });

test("open actions come first, the most urgent on top, for each service", async () => {
  const { home } = setup();
  const { actions, services } = await home();
  const open = actions.filter(({ done }) => !done);
  assert.deepEqual(
    open.map(({ kind }) => kind),
    ["upload", "upload", "upload", "reply", "appointment"],
  );
  assert.equal(
    open.length,
    actions.findIndex(({ done }) => done),
  );
  assert.deepEqual(new Set(services.map(({ id }) => id)), new Set([T2, GST]));
  assert.equal(new Set(actions.map(({ id }) => id)).size, actions.length);
  assert.equal(open[3].serviceId, GST);
});

test("work in one service leaves the other, and other customers, alone", async () => {
  const { provider, access, home } = setup();
  const gst = ({ actions }) => actions.filter((a) => a.serviceId === GST);
  const before = await home();
  provider.openPortal(AMAN);
  const aman = await home();
  provider.openPortal(COMPANY);
  await access.uploadToCase(LEDGER);
  const after = await home();
  assert.deepEqual(gst(after), gst(before));
  const count = ({ actions }) => actions.filter(({ done }) => !done).length;
  assert.equal(count(after), count(before) - 1);
  provider.openPortal(AMAN);
  assert.deepEqual(await home(), aman);
  assert.doesNotMatch(JSON.stringify(aman), /Tesfaye|eng_3204|eng_3227/);
});

test("paper ends the request, a rejection reopens it, a replacement closes it", async () => {
  const { staff, access, action } = setup();
  const { documents } = staff;
  const paper = await documents.receive({
    ...LEDGER,
    source: "paper",
    pages: 2,
    location: "Tray A",
  });
  let ledger = await action(LEDGER_ID);
  assert.deepEqual([ledger.done, ledger.document.status], [true, "paper"]);
  const scan = await documents.attachScan({ ...ids(paper), pages: 2 });
  ledger = await action(LEDGER_ID);
  assert.deepEqual([ledger.done, ledger.document.status], [true, "received"]);

  await documents.reject({ ...ids(scan), reason: "unreadable" });
  ledger = await action(LEDGER_ID);
  assert.equal(ledger.done, false);
  assert.match(JSON.stringify(ledger.document), /unreadable/);
  assert.doesNotMatch(JSON.stringify(ledger), /Tray|usr_/);

  await access.uploadToCase(LEDGER);
  const { items } = await documents.list({ engagementId: T2, limit: 100 });
  const sent = items.find(
    (item) =>
      item.requirementKey === "general_ledger" && item.status === "to_review",
  );
  await documents.verify(check(sent));
  ledger = await action(LEDGER_ID);
  assert.deepEqual([ledger.done, ledger.document.status], [true, "verified"]);
});

test("a rejected copy asks for nothing while another file is valid", async () => {
  const { staff, action } = setup();
  const receive = (source) =>
    staff.documents.receive({ ...LEDGER, source, sample: "pdf" });
  const first = await receive("email");
  const second = await receive("whatsapp");
  await staff.documents.verify(check(first));
  const { version } = await staff.documents.get({ id: second.id });
  await staff.documents.reject({ id: second.id, version, reason: "duplicate" });
  const { done, document } = await action(LEDGER_ID);
  assert.deepEqual([done, document.status], [true, "verified"]);
});

test("a used link stays closed after its file is rejected", async () => {
  const { staff, access } = setup();
  const link = await staff.guestLinks.create({ ...LEDGER, scope: "upload" });
  await access.openLink({ token: link.token });
  await access.uploadToLink({});
  const { items } = await staff.documents.list({
    engagementId: T2,
    limit: 100,
  });
  const sent = items.find(({ source }) => source === "guest");
  await staff.documents.reject({ ...ids(sent), reason: "unreadable" });
  const opened = await access.openLink({ token: link.token });
  assert.deepEqual([opened.used, opened.item.status], [true, "missing"]);
  await assert.rejects(access.uploadToLink({}), failsWith("conflict"));
  // Only a new link takes the new copy.
  const next = await staff.guestLinks.create({ ...LEDGER, scope: "upload" });
  await access.openLink({ token: next.token });
  await access.uploadToLink({});
  assert.equal((await access.getLink()).item.status, "received");
});

test("a visit is confirmed once, by its own customer, until it moves", async () => {
  const { provider, staff, access, home } = setup();
  const [{ id }] = (await home()).appointments;
  const visit = async () => (await home()).appointments[0];
  provider.openPortal(AMAN);
  await assert.rejects(
    access.confirmAppointment({ id }),
    failsWith("not_found"),
  );
  provider.openPortal(COMPANY);
  await access.confirmAppointment({ id });
  await access.confirmAppointment({ id });
  assert.equal((await visit()).confirmed, true);
  const { items } = await staff.activity.list({ customerId: COMPANY });
  assert.equal(
    items.filter(({ kind }) => kind === "appointment_confirmed").length,
    1,
  );
  const booked = await staff.appointments.get({ id });
  await staff.appointments.move({
    ...ids(booked),
    date: toWorkday(addDays(getToday(), 14)),
    time: "15:00",
    kind: booked.kind,
    assignedTo: booked.assignedTo,
  });
  assert.equal((await visit()).confirmed, false);
});

test("asking for a call adds one task, also when it is sent twice", async () => {
  const { staff, access, home } = setup();
  assert.deepEqual((await home()).callback, { available: true, pending: null });
  await access.requestCallback({ topic: "document" }, { idempotencyKey: "a" });
  await access.requestCallback({ topic: "document" }, { idempotencyKey: "a" });
  await access.requestCallback({ topic: "document" });
  const { items } = await staff.followUps.list({
    customerId: COMPANY,
    view: "open",
  });
  assert.equal(items.filter(({ source }) => source === "callback").length, 1);
  assert.equal((await home()).callback.pending.topic, "document");
});

test("no call is offered when contact is restricted", async () => {
  const data = structuredClone(tables);
  Object.assign(
    data.customers.find(({ id }) => id === COMPANY),
    { contactRestricted: true },
  );
  const { access, home } = setup(data);
  const answer = await home();
  assert.equal(answer.callback.available, false);
  assert.doesNotMatch(JSON.stringify(answer), /restrict/i);
  await assert.rejects(
    access.requestCallback({ topic: "document" }),
    failsWith("contact_blocked"),
  );
});

test("staff see the actions of the portal, for customers without an account too", async () => {
  const { staff, home } = setup();
  const { items } = await staff.customers.listActions({ customerId: COMPANY });
  assert.deepEqual(
    items.map(({ id, done }) => [id, done]),
    (await home()).actions.map(({ id, done }) => [id, done]),
  );
  const selam = await staff.customers.listActions({ customerId: "cus_1042" });
  assert.ok(selam.items.some(({ kind, done }) => kind === "intake" && !done));
});
