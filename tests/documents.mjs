// Documents from every source: receipt, matching, checks and permissions.
import test from "node:test";
import assert from "node:assert/strict";
import { tables } from "../src/mocks/data/index.js";
import { createMockProvider } from "../src/mocks/provider.js";
import { createServices } from "../src/services/create-services.js";

const CASE = "eng_3202"; // Selam, T1 2025: T4 received, investments missing.
const OTHER = "eng_3225"; // Selam, GST/HST.
const ITEM = { engagementId: CASE, requirementKey: "investment_slips" };

const failsWith =
  (code, ...fields) =>
  (error) => {
    assert.equal(error.code, code);
    if (fields.length) assert.deepEqual(Object.keys(error.fields), fields);
    return true;
  };
function setup(changes = {}) {
  const provider = createMockProvider(
    { latency: 0 },
    { ...structuredClone(tables), ...changes },
  );
  const services = createServices(() => provider);
  const requirement = async (engagementId, key) =>
    (await services.documentRequirements.list({ engagementId })).items.find(
      (item) => item.key === key,
    );
  const counts = async () => (await services.dashboard.getSummary()).documents;
  return { provider, requirement, counts, ...services };
}
const check = ({ id, version }) => ({ id, version, confirmed: true });

test("counts match the lists they open", async () => {
  const { documents, counts } = setup();
  const { missing, ...views } = await counts();
  for (const [view, count] of Object.entries(views)) {
    assert.ok(count > 0, view);
    assert.equal((await documents.list({ view })).totalCount, count, view);
  }
  assert.equal((await documents.listMissing()).totalCount, missing);
  const { items } = await documents.listFolders({ limit: 100 });
  const open = items.filter((item) => !item.case.closedAt);
  assert.equal(
    open.reduce((sum, item) => sum + item.missing, 0),
    missing,
  );
});

test("paper waits for its scan, and a receipt is not a check", async () => {
  const { documents, requirement, counts } = setup();
  const before = await counts();
  const paper = { ...ITEM, source: "paper", pages: 3, location: "Tray A" };
  await assert.rejects(
    documents.receive({ ...paper, pages: undefined }),
    failsWith("validation_failed", "pages"),
  );
  const file = await documents.receive(paper);
  assert.equal(file.status, "awaiting_scan");
  assert.equal(
    (await requirement(CASE, ITEM.requirementKey)).status,
    "received",
  );
  assert.equal((await counts()).missing, before.missing - 1);
  assert.equal((await counts()).verified, before.verified);
  await assert.rejects(documents.verify(check(file)), failsWith("conflict"));

  const { id, version } = file;
  await assert.rejects(
    documents.attachScan({ id, version, pages: 2 }),
    failsWith("validation_failed", "pages"),
  );
  const scanned = await documents.attachScan({ id, version, pages: 3 });
  assert.equal(scanned.status, "to_review");
  // Where the paper is, and who took it in, stays on record.
  assert.equal(scanned.location, "Tray A");
  const done = await documents.verify(check(scanned));
  assert.deepEqual(
    done.history.map(({ event }) => event),
    ["verified", "scanned", "received"],
  );
  assert.ok(done.history.every(({ actorName, at }) => actorName && at));
  assert.equal(
    (await requirement(CASE, ITEM.requirementKey)).status,
    "accepted",
  );
});

test("an attachment without a case is matched by a person", async () => {
  const { documents, customers, requirement } = setup();
  const file = await documents.receive({
    source: "whatsapp",
    engagementId: null,
    requirementKey: null,
  });
  assert.equal(file.status, "unmatched");
  const { customer } = (await documents.listFolders({ search: "E-3202" }))
    .items[0].case;
  const held = () => documents.list({ customerId: customer.id, limit: 100 });
  const before = (await held()).totalCount;
  await assert.rejects(documents.verify(check(file)), failsWith("conflict"));
  await assert.rejects(
    documents.match({ ...check(file), ...ITEM, confirmed: false }),
    failsWith("validation_failed", "confirmed"),
  );
  // A document type of another service does not exist in this case.
  await assert.rejects(
    documents.match({
      ...check(file),
      ...ITEM,
      requirementKey: "sales_records",
    }),
    failsWith("validation_failed", "requirementKey"),
  );
  const matched = await documents.match({ ...check(file), ...ITEM });
  assert.equal(matched.status, "to_review");
  assert.equal((await held()).totalCount, before + 1);
  assert.equal(
    (await documents.list({ engagementId: OTHER, limit: 100 })).items.some(
      ({ id }) => id === file.id,
    ),
    false,
  );

  const removed = await documents.unmatch({
    id: matched.id,
    version: matched.version,
  });
  assert.equal(removed.status, "unmatched");
  assert.equal(removed.case, null);
  assert.equal((await held()).totalCount, before);
  assert.equal(
    (await requirement(CASE, ITEM.requirementKey)).status,
    "missing",
  );
  assert.ok(await customers.get({ id: customer.id }));
});

test("a file on hold has no preview and cannot be approved", async () => {
  const { documents, requirement } = setup();
  const file = await documents.receive({
    ...ITEM,
    source: "email",
    sample: "unsupported",
  });
  assert.equal(file.status, "on_hold");
  assert.equal((await documents.get({ id: file.id })).hasPreview, false);
  assert.equal(
    (await requirement(CASE, ITEM.requirementKey)).status,
    "missing",
  );
  for (const step of [
    () => documents.verify(check(file)),
    () => documents.match({ ...check(file), ...ITEM }),
  ])
    await assert.rejects(step(), failsWith("conflict"));
  const rejected = await documents.reject({
    id: file.id,
    version: file.version,
    reason: "unsupported",
  });
  // Looking again never releases it.
  const again = await documents.reopen({
    id: file.id,
    version: rejected.version,
  });
  assert.equal(again.status, "on_hold");
});

test("rejecting one copy leaves an item with a verified copy closed", async () => {
  const { documents, requirement } = setup();
  const receive = (sample) =>
    documents.receive({ ...ITEM, source: "email", sample });
  const first = await documents.verify(check(await receive("pdf")));
  const copy = await receive("duplicate");
  // Never approved by itself.
  assert.equal(copy.status, "to_review");
  const detail = await documents.get({ id: copy.id });
  assert.equal(detail.duplicateOf, first.reference);
  assert.equal(detail.hasVerifiedCopy, true);
  await documents.reject({
    id: copy.id,
    version: copy.version,
    reason: "duplicate",
  });
  const item = await requirement(CASE, ITEM.requirementKey);
  assert.equal(item.status, "accepted");
  assert.equal(item.replacementReason, null);
  assert.equal(item.documents.length, 2);
});

test("a rejected file asks for a replacement, and the request is kept", async () => {
  const { documents, documentRequirements, requirement } = setup();
  const key = "sales_records";
  const item = await requirement("eng_3203", key);
  assert.equal(item.status, "missing");
  assert.equal(item.replacementReason, "unreadable");
  const before = (await documents.listRequests()).totalCount;
  await documentRequirements.request({
    engagementId: "eng_3203",
    keys: [key],
    message: "",
  });
  const { items, totalCount } = await documents.listRequests();
  assert.equal(totalCount, before + 1);
  assert.equal(items[0].items[0].status, "missing");
  assert.ok((await requirement("eng_3203", key)).requestedAt);

  // The answer to the request is rejected too, so it must be asked again.
  const file = await documents.receive({
    source: "email",
    engagementId: "eng_3203",
    requirementKey: key,
  });
  await documents.reject({
    id: file.id,
    version: file.version,
    reason: "wrong_period",
  });
  const again = await requirement("eng_3203", key);
  assert.equal(again.requestedAt, null);
  assert.equal(again.replacementReason, "wrong_period");
});

test("contact rules decide which channel a request may use", async () => {
  const { documentRequirements } = setup();
  const ask = (engagementId, keys, channel) =>
    documentRequirements.request({ engagementId, keys, message: "", channel });
  // Elias: a supervisor stopped contact.
  await assert.rejects(
    ask("eng_3201", ["cra_letter"], "email"),
    failsWith("contact_blocked"),
  );
  await assert.rejects(
    ask(CASE, ["investment_slips"], "sms"),
    failsWith("contact_blocked"),
  );
  await ask(CASE, ["investment_slips"], "whatsapp");
});

test("a repeated event or request adds nothing", async () => {
  const { provider, documents } = setup();
  const input = { ...ITEM, source: "whatsapp", eventId: "evt_sample" };
  const first = await documents.receive(input);
  assert.equal((await documents.receive(input)).id, first.id);
  // The same ID from another source is another event.
  assert.notEqual(
    (await documents.receive({ ...input, source: "email" })).id,
    first.id,
  );
  const options = { idempotencyKey: "retry" };
  const one = await provider.documents.receive(
    { ...ITEM, source: "email" },
    options,
  );
  const two = await provider.documents.receive(
    { ...ITEM, source: "email" },
    options,
  );
  assert.equal(one.id, two.id);
});

test("two reviewers cannot decide on the same version", async () => {
  const { documents } = setup();
  const file = await documents.receive({ ...ITEM, source: "email" });
  await documents.verify(check(file));
  await assert.rejects(
    documents.reject({
      id: file.id,
      version: file.version,
      reason: "unreadable",
    }),
    failsWith("stale_record"),
  );
  assert.equal((await documents.get({ id: file.id })).status, "verified");
});

test("reception sees the lists but cannot receive, open or decide", async () => {
  const { provider, documents } = setup();
  const file = await documents.receive({ ...ITEM, source: "email" });
  provider.previewRole("reception");
  for (const step of [
    () =>
      documents.receive({
        ...ITEM,
        source: "paper",
        pages: 1,
        location: "Tray A",
      }),
    () => documents.get({ id: file.id }),
    () => documents.verify(check(file)),
    () =>
      documents.reject({
        id: file.id,
        version: file.version,
        reason: "unreadable",
      }),
    () => documents.unmatch({ id: file.id, version: file.version }),
  ])
    await assert.rejects(step(), failsWith("forbidden"));
  assert.ok((await documents.list()).totalCount);

  provider.previewRole("document_reviewer");
  assert.equal((await documents.verify(check(file))).status, "verified");
});

test("completed work keeps its files", async () => {
  const { documents } = setup();
  const [file] = (await documents.list({ engagementId: "eng_3101" })).items;
  assert.equal(file.status, "verified");
  await assert.rejects(
    documents.reopen({ id: file.id, version: file.version }),
    failsWith("conflict"),
  );
  await assert.rejects(
    documents.receive({
      source: "email",
      engagementId: "eng_3101",
      requirementKey: file.requirementKey,
    }),
    failsWith("conflict"),
  );
});

test("company files need a membership that is still verified", async () => {
  const { engagements, documents, provider } = setup();
  const company = await engagements.create({
    customerId: "cus_1042",
    organizationId: "org_018",
    service: "bookkeeping",
    taxYear: 2026,
    intakeChannel: "email",
  });
  const input = {
    source: "email",
    engagementId: company.id,
    requirementKey: "bank_statements",
  };
  assert.equal((await documents.receive(input)).status, "to_review");
  const without = setup({
    memberships: [],
    engagements: [
      ...structuredClone(tables.engagements),
      {
        ...structuredClone(tables.engagements[0]),
        id: "eng_9001",
        reference: "E-9001",
        customerId: "cus_1042",
        organizationId: "org_018",
        service: "bookkeeping",
      },
    ],
    intakeSubmissions: [
      ...structuredClone(tables.intakeSubmissions),
      {
        ...structuredClone(tables.intakeSubmissions[0]),
        id: "int_9001",
        engagementId: "eng_9001",
        answers: {},
      },
    ],
  });
  await assert.rejects(
    without.documents.receive({ ...input, engagementId: "eng_9001" }),
    failsWith("forbidden"),
  );
  assert.ok(provider);
});

test("an upload link adds one requested file and shows nothing else", async () => {
  const { provider, documents, documentRequirements, requirement } = setup();
  const input = { engagementId: "eng_3203", requirementKey: "sales_records" };
  // Staff use receive. Upload belongs to the customer's own session.
  await assert.rejects(documents.upload(input), failsWith("forbidden"));
  const file = (await documents.list({ engagementId: "eng_3203" })).items[0];

  provider.openSession({
    engagementId: "eng_3203",
    scope: "upload",
    source: "guest",
  });
  assert.deepEqual(await documents.upload(input), {
    requirementKey: "sales_records",
    accepted: true,
  });
  await assert.rejects(documents.upload(input), failsWith("conflict"));
  await assert.rejects(
    documents.upload({ ...input, engagementId: CASE }),
    failsWith("not_found"),
  );
  for (const step of [
    () => documents.list({ engagementId: "eng_3203" }),
    () => documents.get({ id: file.id }),
    () => documents.listFolders(),
    () => documents.listActivity(),
    () => documents.receive({ ...input, source: "email" }),
  ])
    await assert.rejects(step(), failsWith("forbidden"));
  const { items } = await documentRequirements.list({
    engagementId: "eng_3203",
  });
  assert.ok(items.every((item) => item.documents.length === 0));

  provider.openSession(null);
  const [arrived] = (await documents.list({ engagementId: "eng_3203" })).items;
  assert.equal(arrived.source, "guest");
  assert.equal(arrived.status, "to_review");
  assert.equal(
    (await requirement("eng_3203", "sales_records")).status,
    "received",
  );
});

test("the activity log holds every step", async () => {
  const { documents, activity } = setup();
  const file = await documents.receive({ ...ITEM, source: "email" });
  await documents.reject({
    id: file.id,
    version: file.version,
    reason: "unreadable",
  });
  const { items } = await documents.listActivity({ search: "E-3202" });
  assert.deepEqual(
    items
      .slice(0, 2)
      .map(({ event }) => event)
      .toSorted(),
    ["received", "rejected"],
  );
  const history = await activity.list({ customerId: "cus_1042" });
  assert.deepEqual(
    history.items.slice(0, 2).map(({ kind }) => kind),
    ["document_rejected", "document_received"],
  );
});
