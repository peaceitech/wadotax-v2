// Service layer with the mock provider behind it.
import test from "node:test";
import assert from "node:assert/strict";
import { accessModes } from "../src/lib/constants.js";
import { errorMessages } from "../src/lib/labels.js";
import { createMockProvider } from "../src/mocks/provider.js";
import { createServices, operations } from "../src/services/create-services.js";
import { errorStatus } from "../src/services/errors.js";

function setup(settings = {}) {
  const provider = createMockProvider({ latency: 0, ...settings });
  return createServices(() => provider);
}
const failsWith = (code, fields) => (error) => {
  assert.equal(error.name, "ServiceError");
  assert.equal(error.code, code);
  if (fields) assert.deepEqual(Object.keys(error.fields).sort(), fields);
  return true;
};

// A new customer whose answers leave nothing for staff to check.
const personalAnswers = {
  newAddress: "unsure",
  movedToCanada: "no",
  residence: "ontario",
  maritalStatus: "single",
  maritalChanged: "no",
  dependants: "no",
  incomeSources: ["employment"],
};

async function openEngagement(services, accessMode = "staff_assisted") {
  const customer = await services.customers.create({
    displayName: "Fictional Person",
    preferredChannel: "email",
    accessMode,
    identityVerified: true,
  });
  const engagement = await services.engagements.create({
    customerId: customer.id,
    service: "personal_t1",
    taxYear: 2026,
    intakeChannel: "email",
  });
  return { customer, engagement };
}

test("the mock provider supplies every operation", () => {
  const provider = createMockProvider();
  for (const [entity, names] of Object.entries(operations))
    for (const name of names)
      assert.equal(typeof provider[entity]?.[name], "function", entity + name);
});

test("every error code has a message", () =>
  assert.deepEqual(
    Object.keys(errorMessages).sort(),
    Object.keys(errorStatus).sort(),
  ));

test("records refer only to records that exist", async () => {
  const services = setup();
  const all = async (entity, input) =>
    (await services[entity].list(input)).items;
  const customers = await all("customers", { limit: 100 });
  const engagements = await all("engagements", {
    limit: 100,
    includeClosed: true,
  });
  const staff = await all("staffUsers");
  const has = (list, id) => list.some((item) => item.id === id);
  for (const item of engagements) {
    assert.ok(has(customers, item.customerId));
    assert.ok(!item.assignedTo || has(staff, item.assignedTo));
    const files = await all("documents", { engagementId: item.id });
    for (const { documentIds } of await all("documentRequirements", {
      engagementId: item.id,
    }))
      for (const id of documentIds) assert.ok(has(files, id), id);
    assert.equal((await all("invoices", { engagementId: item.id })).length, 1);
  }
});

test("fictional data follows the project's privacy rules", async () => {
  const services = setup();
  const { items } = await services.customers.list({ limit: 100 });
  for (const { email, phone } of items) {
    if (email) assert.match(email, /@example\.com$/);
    if (phone) assert.match(phone, /-555-01\d\d$/);
  }
  const everything = JSON.stringify([
    items,
    await services.engagements.list({ limit: 100, includeClosed: true }),
    await services.documents.list(),
  ]);
  assert.doesNotMatch(everything, /\b\d{3}[ -]?\d{3}[ -]?\d{3}\b/);
});

test("one customer has engagements across services and years", async () => {
  const services = setup();
  const customerId = "cus_1039";
  const open = await services.engagements.list({ customerId });
  assert.equal(open.totalCount, 2);
  const { items } = await services.engagements.list({
    customerId,
    includeClosed: true,
  });
  assert.deepEqual(
    items.map(({ service, taxYear }) => `${service} ${taxYear}`),
    ["corporate_t2 2026", "gst_hst 2026", "corporate_t2 2025", "gst_hst 2026"],
  );
  const added = await services.engagements.create({
    customerId,
    service: "cra_letter",
    taxYear: 2026,
    intakeChannel: "phone",
  });
  assert.equal(added.customer.id, customerId);
  assert.equal((await services.engagements.list({ customerId })).totalCount, 3);
  assert.equal(
    (await services.customers.list({ search: "Tesfaye Log" })).totalCount,
    1,
  );
});

for (const accessMode of accessModes)
  test(`${accessMode} follows the shared workflow to ready`, async () => {
    const services = setup();
    const { engagement } = await openEngagement(services, accessMode);
    const engagementId = engagement.id;
    const status = async () =>
      (await services.engagements.get({ id: engagementId })).status;
    assert.equal(await status(), "intake");

    const intake = await services.intake.get({ engagementId });
    await services.intake.submit({
      engagementId,
      version: intake.version,
      answers: { ...personalAnswers, newAddress: "1 Sample Street" },
      confirmed: true,
    });
    // The address waits for staff before anything else can happen.
    assert.equal(await status(), "follow_up");
    const { items } = await services.followUps.list({ engagementId });
    assert.equal(items.length, 1);
    await services.followUps.complete(items[0]);
    assert.equal(await status(), "missing_documents");

    // A document for every item, and a person who checks each one.
    const { items: needed } = await services.documentRequirements.list({
      engagementId,
    });
    for (const { key } of needed)
      await services.documents.receive({
        source: "email",
        engagementId,
        requirementKey: key,
      });
    assert.equal(await status(), "review");
    const { items: files } = await services.documents.list({ engagementId });
    for (const { id, version } of files)
      await services.documents.verify({ id, version, confirmed: true });
    assert.equal(await status(), "ready");
  });

test("changing the access mode keeps the same records", async () => {
  const services = setup();
  const before = await services.engagements.get({ id: "eng_3205" });
  const customer = await services.customers.get({ id: before.customerId });
  for (const [index, accessMode] of accessModes.entries()) {
    await services.customers.update({
      id: customer.id,
      version: customer.version + index,
      accessMode,
    });
    const after = await services.engagements.get({ id: before.id });
    assert.equal(after.status, "ready");
    assert.equal(after.customer.accessMode, accessMode);
  }
  assert.equal((await services.engagements.list()).totalCount, 29);
});

test("lists search, filter, paginate and can be empty", async () => {
  const { engagements } = setup();
  const count = async (query) => (await engagements.list(query)).totalCount;
  assert.equal(await count({ search: " liya " }), 1);
  assert.equal(await count({ search: "WT-1042" }), 2);
  assert.equal(await count({ search: "E-3201" }), 1);
  assert.equal(await count({ status: "intake" }), 3);
  assert.equal(await count({ accessMode: "registered" }), 5);
  assert.equal(await count({ service: "personal_t1", taxYear: 2024 }), 0);

  const first = await engagements.list({ limit: 20 });
  const second = await engagements.list({
    limit: 20,
    cursor: first.nextCursor,
  });
  assert.equal(
    new Set([...first.items, ...second.items].map((i) => i.id)).size,
    29,
  );
  assert.equal(second.nextCursor, null);

  assert.deepEqual(await engagements.list({ search: "nobody" }), {
    items: [],
    nextCursor: null,
    totalCount: 0,
    scopeCounts: { all: 0, my_tasks: 0, due_today: 0 },
  });
});

test("invalid input is rejected with the field names", async () => {
  const services = setup();
  await assert.rejects(
    services.customers.create({
      displayName: "  ",
      email: "not-an-email",
      phone: "12345",
      preferredChannel: "email",
      accessMode: "staff_assisted",
    }),
    failsWith("validation_failed", ["displayName", "email", "phone"]),
  );
  await assert.rejects(
    services.customers.create({
      displayName: "Fictional Person",
      preferredChannel: "email",
      accessMode: "guest",
      sin: "not accepted",
    }),
    failsWith("validation_failed"),
  );
  await assert.rejects(
    services.engagements.update({ id: "eng_3202", version: 1, taxYear: 2025 }),
    failsWith("validation_failed"),
  );
  await assert.rejects(
    services.engagements.update({
      id: "eng_3202",
      version: 1,
      assignedTo: "usr_nobody",
    }),
    failsWith("validation_failed", ["assignedTo"]),
  );
});

test("intake saves drafts with gaps but checks a submission", async () => {
  const services = setup();
  const { engagement } = await openEngagement(services);
  const engagementId = engagement.id;
  const draft = await services.intake.saveDraft({
    engagementId,
    version: 1,
    answers: { incomeSources: ["self_employment"], unknownQuestion: "x" },
  });
  assert.equal(draft.state, "draft");
  assert.deepEqual(draft.answers, { incomeSources: ["self_employment"] });

  const input = { engagementId, version: draft.version, confirmed: true };
  await assert.rejects(
    services.intake.submit({
      ...input,
      answers: { ...personalAnswers, incomeSources: ["self_employment"] },
    }),
    failsWith("validation_failed", [
      "businessExpenses",
      "gstRegistered",
      "vehicle",
    ]),
  );
  await assert.rejects(
    services.intake.saveDraft({
      engagementId,
      version: draft.version,
      answers: { residence: "moon" },
    }),
    failsWith("validation_failed", ["residence"]),
  );
  const submitted = await services.intake.submit({
    ...input,
    answers: personalAnswers,
  });
  assert.equal(submitted.state, "submitted");
  assert.equal(
    (await services.engagements.get({ id: engagementId })).status,
    "follow_up",
  );
});

test("document progress survives a changed answer", async () => {
  const services = setup();
  const engagementId = "eng_3202";
  const list = async () =>
    (await services.documentRequirements.list({ engagementId })).items;
  const find = async () =>
    (await list()).find(({ key }) => key === "platform_summary");
  const answer = async (incomeSources) => {
    const { version, answers } = await services.intake.get({ engagementId });
    await services.intake.saveDraft({
      engagementId,
      version,
      answers: { ...answers, incomeSources },
    });
  };
  await answer(["employment", "rideshare"]);
  const record = await find();
  assert.equal(record.suggested, true);
  await services.documents.receive({
    source: "email",
    engagementId,
    requirementKey: record.key,
  });
  // The file stays in the list, and only staff decide what happens to it.
  await answer(["employment"]);
  assert.equal((await list()).length, 2);
  assert.equal((await find()).status, "received");
  assert.equal((await find()).suggested, false);
  await answer(["employment", "rideshare"]);
  assert.equal((await find()).status, "received");
  assert.equal((await find()).suggested, true);
});

test("a change based on an old version is rejected", async () => {
  const { customers } = setup();
  const { id, version } = await customers.get({ id: "cus_1036" });
  await customers.update({ id, version, preferredLanguage: "fr" });
  await assert.rejects(
    customers.update({ id, version, preferredLanguage: "am" }),
    failsWith("stale_record"),
  );
  assert.equal((await customers.get({ id })).preferredLanguage, "fr");
});

test("failures reach the caller as service errors", async () => {
  const failures = { "engagements.list": "network_error" };
  const services = setup({ failures });
  await assert.rejects(services.engagements.list(), failsWith("network_error"));
  delete failures["engagements.list"];
  assert.equal((await services.engagements.list()).items.length, 25);
  await assert.rejects(
    services.customers.get({ id: "cus_nobody" }),
    failsWith("not_found"),
  );

  const broken = createServices(() => ({
    customers: {
      list: async () => {
        throw new TypeError("Unexpected");
      },
    },
  }));
  await assert.rejects(broken.customers.list(), failsWith("server_error"));
  await assert.rejects(broken.invoices.list(), failsWith("not_configured"));
});

test("a cancelled request stops and is not a service error", async () => {
  const services = setup({ latency: 5000 });
  const controller = new AbortController();
  const request = services.engagements.list({}, { signal: controller.signal });
  setTimeout(() => controller.abort(), 5);
  await assert.rejects(request, { name: "AbortError" });
});

test("returned records are copies", async () => {
  const { customers } = setup();
  const record = await customers.get({ id: "cus_1036" });
  record.displayName = "Changed";
  assert.equal(
    (await customers.get({ id: "cus_1036" })).displayName,
    "Hana Ali",
  );
});
