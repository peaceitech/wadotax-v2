// Customer 360: contact rules, permissions, history and reminders.
import test from "node:test";
import assert from "node:assert/strict";
import {
  contactChannels,
  permissions,
  staffRoles,
} from "../src/lib/constants.js";
import { addDays, addMonths, getToday } from "../src/lib/dates.js";
import {
  getContactBlock,
  maskEmail,
  maskPhone,
} from "../src/lib/workflow/contact.js";
import { createMockProvider } from "../src/mocks/provider.js";
import { createServices } from "../src/services/create-services.js";

const setup = (role) => {
  const provider = createMockProvider({ latency: 0 });
  if (role) provider.previewRole(role);
  return createServices(() => provider);
};
const failsWith = (code, fields) => (error) => {
  assert.equal(error.code, code);
  if (fields) assert.deepEqual(Object.keys(error.fields).sort(), fields);
  return true;
};
const customerId = "cus_1042";
const engagementId = "eng_3202";

test("contact needs an address, verification and consent, each on its own", () => {
  const customer = {
    phone: "416-555-0100",
    email: "sample@example.com",
    preferredChannel: "sms",
    accessMode: "registered",
    contactRestricted: false,
    contactVerified: true,
    consents: { whatsapp: "express", sms: "unknown", email: "unknown" },
  };
  const blocks = (changes) =>
    Object.fromEntries(
      contactChannels.map((channel) => [
        channel,
        getContactBlock({ ...customer, ...changes }, channel),
      ]),
    );
  // Preferring SMS is not consent to SMS.
  assert.deepEqual(blocks(), {
    phone: null,
    email: null,
    whatsapp: null,
    sms: "no_consent",
  });
  const all = (code) =>
    Object.fromEntries(contactChannels.map((channel) => [channel, code]));
  assert.deepEqual(blocks({ contactVerified: false }), all("unverified"));
  assert.deepEqual(blocks({ contactRestricted: true }), all("restricted"));
  assert.equal(blocks({ phone: null }).whatsapp, "no_address");
  assert.equal(
    blocks({ consents: { email: "unsubscribed" } }).email,
    "no_consent",
  );
});

test("months end on their last day", () => {
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonths("2026-12-31", 2), "2027-02-28");
  assert.equal(addMonths("2026-03-31", -1), "2026-02-28");
});

test("lists hide contact details but can be searched by them", async () => {
  const { customers } = setup();
  assert.equal(maskPhone("416-555-0142"), "•••-•••-0142");
  assert.equal(maskEmail("selam@example.com"), "s•••@example.com");
  for (const search of [
    "416-555-0142",
    "4165550142",
    "selam1042@",
    "WT-1042",
  ]) {
    const { items } = await customers.list({ search });
    assert.deepEqual(
      items.map(({ id }) => id),
      [customerId],
      search,
    );
    assert.ok(!("phone" in items[0]) && !("email" in items[0]));
    assert.equal(items[0].openEngagements, 2);
  }
});

test("previous and next follow the list that staff came from", async () => {
  const { customers } = setup();
  const filters = { accessMode: "guest" };
  const { items } = await customers.list(filters);
  const position = await customers.getPosition({ id: items[1].id, ...filters });
  assert.deepEqual(position, {
    position: 2,
    totalCount: items.length,
    previousId: items[0].id,
    nextId: items[2].id,
  });
  // A customer outside the filter is shown within the whole list.
  const other = await customers.getPosition({ id: customerId, ...filters });
  assert.equal(other.position, 1);
  assert.equal(other.previousId, null);
  assert.ok(other.totalCount > items.length);
  await assert.rejects(
    customers.getPosition({ id: "cus_9999" }),
    failsWith("not_found"),
  );
});

test("the server refuses contact that is not allowed", async () => {
  const { communications, documentRequirements } = setup();
  const write = (id, channel) =>
    communications.create({
      customerId: id,
      channel,
      subject: "Hello",
      body: "Hi",
    });
  await assert.rejects(write(customerId, "sms"), failsWith("contact_blocked"));
  await assert.rejects(
    write("cus_1037", "phone"),
    failsWith("contact_blocked"),
  );
  await assert.rejects(
    documentRequirements.request({
      engagementId: "eng_3201",
      keys: ["supporting_records"],
      message: "",
    }),
    failsWith("contact_blocked"),
  );
  assert.equal((await write(customerId, "whatsapp")).direction, "outbound");
});

test("an entry cannot be linked to another customer's work", async () => {
  const { notes, followUps, communications } = setup();
  const mixed = { customerId, engagementId: "eng_3207" };
  const refused = failsWith("validation_failed", ["engagementId"]);
  await assert.rejects(notes.create({ ...mixed, body: "Note" }), refused);
  await assert.rejects(
    communications.create({ ...mixed, channel: "phone", body: "Call" }),
    refused,
  );
  await assert.rejects(
    followUps.create({ ...mixed, task: "Task", dueOn: getToday() }),
    refused,
  );
});

test("a repeated request creates one record", async () => {
  const { notes, activity } = setup();
  const before = (await activity.list({ customerId })).totalCount;
  const input = { customerId, engagementId, body: "Called back" };
  const [first, second] = await Promise.all([
    notes.create(input, { idempotencyKey: "one" }),
    notes.create(input, { idempotencyKey: "one" }),
  ]);
  assert.equal(first.id, second.id);
  assert.equal((await activity.list({ customerId })).totalCount, before + 1);
  await notes.create(input, { idempotencyKey: "two" });
  assert.equal((await activity.list({ customerId })).totalCount, before + 2);
});

test("a follow-up is scheduled, listed and completed", async () => {
  const { followUps, activity } = setup();
  const create = (dueOn) =>
    followUps.create({ customerId, engagementId, task: "Ask again", dueOn });
  await assert.rejects(
    create(addDays(getToday(), -1)),
    failsWith("validation_failed", ["dueOn"]),
  );
  const { id, version } = await create(getToday());
  const open = () => followUps.list({ customerId }).then(({ items }) => items);
  assert.equal((await open()).length, 1);
  await followUps.complete({ id, version });
  assert.deepEqual(await open(), []);
  await assert.rejects(
    followUps.complete({ id, version }),
    failsWith("stale_record"),
  );
  const { items } = await activity.list({ customerId });
  assert.deepEqual(
    items.slice(0, 2).map(({ kind }) => kind),
    ["follow_up_completed", "follow_up_scheduled"],
  );
});

test("documents of open work are listed together and can be requested", async () => {
  const { documentRequirements } = setup();
  const list = () =>
    documentRequirements.list({ customerId }).then(({ items }) => items);
  const missing = (await list()).filter(({ status }) => status === "missing");
  assert.ok(missing.length > 0);
  await documentRequirements.request({
    engagementId: missing[0].engagementId,
    keys: [missing[0].key],
    message: "",
  });
  const asked = (await list()).find(({ id }) => id === missing[0].id);
  assert.ok(asked.requestedAt);
  assert.equal(asked.status, "missing");
});

test("completed work cannot be changed", async () => {
  const { engagements, documentRequirements } = setup();
  const { id, version } = await engagements.get({ id: "eng_3101" });
  await assert.rejects(
    engagements.update({ id, version, priority: "urgent" }),
    failsWith("conflict"),
  );
  const { items } = await documentRequirements.list({ engagementId: id });
  await assert.rejects(
    documentRequirements.update({
      id: items[0].id,
      version: items[0].version,
      status: "missing",
    }),
    failsWith("conflict"),
  );
  const [again] = (await documentRequirements.list({ engagementId: id })).items;
  assert.equal(again.status, "accepted");
});

test("changing access keeps the customer, the work and the history", async () => {
  const { customers, engagements, activity } = setup();
  const before = await customers.get({ id: customerId });
  const work = await engagements.list({ customerId, includeClosed: true });
  const history = (await activity.list({ customerId })).totalCount;
  const after = await customers.update({
    id: customerId,
    version: before.version,
    accessMode: "registered",
  });
  assert.equal(after.id, before.id);
  assert.equal(after.reference, before.reference);
  const later = await engagements.list({ customerId, includeClosed: true });
  assert.deepEqual(
    later.items.map(({ id }) => id),
    work.items.map(({ id }) => id),
  );
  assert.equal((await activity.list({ customerId })).totalCount, history + 1);
});

test("each role is limited by the server, not by the screen", async () => {
  for (const role of staffRoles) {
    const { currentUser, invoices, engagements, notes } = setup(role);
    const me = await currentUser.get();
    assert.deepEqual(me.roles, [role]);
    const allowed = async (permission, action) => {
      if (me.permissions.includes(permission)) await action();
      else await assert.rejects(action(), failsWith("forbidden"));
    };
    await allowed("billing.view", () => invoices.list({ customerId }));
    await allowed("notes.create", () =>
      notes.create({ customerId, body: "Note" }),
    );
    const { id, version } = await engagements.get({ id: engagementId });
    await allowed("engagements.reassign", () =>
      engagements.update({ id, version, assignedTo: "usr_nora" }),
    );
  }
  const admin = await setup("business_admin").currentUser.get();
  assert.deepEqual(admin.permissions, permissions);
});

test("links say whether they were verified and never include tax details", async () => {
  const { relationships } = setup();
  const { people, organizations } = await relationships.list({ customerId });
  assert.deepEqual(people[0].customer, {
    id: "cus_1041",
    reference: "WT-1041",
    displayName: "Daniel Tola",
  });
  assert.equal(people[0].authorized, false);
  assert.equal(organizations[0].verified, true);
  const { company } = await relationships.list({ customerId: "cus_1039" });
  assert.deepEqual(
    company.members.map(({ verified }) => verified),
    [true, false, false],
  );
});
