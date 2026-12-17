// The staff prototype's combined case, saved through the real service index.
import test from "node:test";
import assert from "node:assert/strict";

const settings = (globalThis.__WADOTAX_MOCK__ = { latency: 0, failures: {} });
const services = await import("../src/services/prototype.js");
const { createBlankCase, loadCase, loadQueue, previewCase, saveCase } =
  await import("../src/features/staff-prototype/case-records.js");

test.beforeEach(async () => {
  settings.failures = {};
  await services.resetFictionalData();
});

test("the queue keeps the original nine cases and their statuses", async () => {
  const { items } = await loadQueue();
  assert.deepEqual(
    items.map(({ reference, name, status, feeCents }) =>
      [reference, name, status, feeCents / 100].join(" "),
    ),
    [
      "WT-1042 Selam Bekele intake 50",
      "WT-1041 Daniel Tola review 50",
      "WT-1040 Liya Abdi missing_documents 80",
      "WT-1039 Noah Tesfaye review 500",
      "WT-1038 Sara Yusuf intake 50",
      "WT-1037 Elias Alemu follow_up 75",
      "WT-1036 Hana Ali review 50",
      "WT-1035 Aman Girma ready 150",
      "WT-1034 Ruth Berhe intake 50",
    ],
  );
});

test("the preview matches the saved status", async () => {
  const { items } = await loadQueue();
  for (const item of items) {
    const { draft } = await loadCase(item);
    assert.equal(previewCase(draft).status, item.status, item.reference);
  }
});

test("saving an unchanged case changes nothing", async () => {
  const [item] = (await loadQueue()).items;
  const { records, draft } = await loadCase(item);
  await saveCase(records, draft);
  assert.deepEqual((await loadCase(item)).records, records);
});

test("edits reach each separate record", async () => {
  const [item] = (await loadQueue()).items;
  const { records, draft } = await loadCase(item);
  const saved = await saveCase(records, {
    ...draft,
    name: " Selam B. ",
    verified: true,
    hold: true,
    confirmed: true,
    answers: { selfEmployed: "yes", vehicleForWork: "yes" },
    documents: { ...draft.documents, vehicle_records: "received" },
  });
  assert.equal(saved.customer.displayName, "Selam B.");
  assert.equal(saved.status, "follow_up");
  const { draft: after } = await loadCase(item);
  assert.equal(after.documents.vehicle_records, "received");
  assert.equal(after.hold, true);
});

test("a retry after a failure does not create a second customer", async () => {
  const { offerings } = await loadQueue();
  const draft = { ...createBlankCase(offerings), name: "Fictional Person" };
  let records = {};
  const keep = (next) => (records = next);
  for (const step of ["engagements.create", "intake.get"]) {
    settings.failures = { [step]: "server_error" };
    await assert.rejects(saveCase(records, draft, keep), {
      code: "server_error",
    });
  }
  settings.failures = {};
  const saved = await saveCase(records, draft, keep);
  assert.equal(saved.customer.reference, "WT-1043");
  const search = { search: "Fictional Person" };
  assert.equal((await services.customers.list(search)).totalCount, 1);
  assert.equal((await services.engagements.list(search)).totalCount, 1);
});
