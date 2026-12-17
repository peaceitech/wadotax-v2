// Preparation checks, independent review, authorization and filing readiness.
import test from "node:test";
import assert from "node:assert/strict";
import { getToday } from "../src/lib/dates.js";
import { createMockProvider } from "../src/mocks/provider.js";
import { createServices } from "../src/services/create-services.js";

const T1 = "eng_3220"; // Maya prepares it. Two checks are done.
const GST = "eng_3225"; // Daniel prepared it. Maya reviews it.
const T2 = "eng_3216"; // Approved. Waits for the customer.
const today = getToday();

const failsWith =
  (code, ...fields) =>
  (error) => {
    assert.equal(error.code, code);
    if (fields.length) assert.deepEqual(Object.keys(error.fields), fields);
    return true;
  };
function setup() {
  const provider = createMockProvider({ latency: 0 });
  const services = createServices(() => provider);
  const { preparations } = services;
  const get = (engagementId) => preparations.get({ engagementId });
  const decide = async (engagementId, checkKey, values) => {
    const { version, checks } = await get(engagementId);
    const { stamp } = checks.find(({ key }) => key === checkKey).evidence;
    return preparations.decide({
      engagementId,
      version,
      checkKey,
      stamp,
      ...values,
    });
  };
  const confirm = (id, key, resolution = "") =>
    decide(id, key, { decision: "confirmed", resolution });
  const flag = (id, key, values) =>
    decide(id, key, {
      decision: "correction",
      reason: "mismatch",
      assignedTo: "usr_daniel",
      dueOn: today,
      ...values,
    });
  const step = async (name, engagementId, values) => {
    const { version } = await get(engagementId);
    return preparations[name]({ engagementId, version, ...values });
  };
  const finish = async (id) => {
    await step("attachWorkingFile", id);
    for (const { key, decision } of (await get(id)).checks)
      if (decision !== "confirmed") await confirm(id, key, "Corrected");
    return get(id);
  };
  return { provider, get, decide, confirm, flag, step, finish, ...services };
}
const checkOf = ({ checks }, key) => checks.find((item) => item.key === key);

test("checks follow the service, the intake and the documents", async () => {
  const { get } = setup();
  const keys = async (id) => (await get(id)).checks.map(({ key }) => key);
  assert.deepEqual(await keys(T1), [
    "identity",
    "household",
    "income",
    "expenses",
    "documents",
    "summary",
  ]);
  assert.ok((await keys(T2)).includes("company"));
  // Without work of their own, there are no expenses to check.
  assert.ok(!(await keys("eng_3214")).includes("expenses"));
  const income = checkOf(await get(T1), "income").evidence;
  assert.deepEqual(
    income.documents.map(({ key }) => key),
    ["t4_slips", "platform_summary"],
  );
  assert.ok(income.documents.every(({ files }) => files.length));
});

test("preparation starts only when the case is ready", async () => {
  const { get, engagements, decide } = setup();
  const before = await get("eng_3223");
  assert.equal(before.state, "not_started");
  assert.equal(before.version, null);
  await assert.rejects(
    decide("eng_3223", "identity", { decision: "confirmed", version: 1 }),
    failsWith("conflict"),
  );
  const { version } = await engagements.get({ id: "eng_3223" });
  const started = await engagements.update({
    id: "eng_3223",
    version,
    stage: "in_progress",
  });
  assert.equal(started.preparation.state, "preparing");
  assert.equal((await get("eng_3223")).history[0].event, "started");
});

test("a missing file blocks its checks until it is verified", async () => {
  const { get, confirm, documents } = setup();
  const { items } = await documents.list({ engagementId: T1, limit: 100 });
  const slip = items.find(
    ({ requirementKey }) => requirementKey === "t4_slips",
  );
  const open = await documents.reopen({ id: slip.id, version: slip.version });
  const blocked = checkOf(await get(T1), "income");
  assert.match(blocked.blockers[0], /T4 employment slips: received/);
  await assert.rejects(
    confirm(T1, "income"),
    failsWith("validation_failed", "checkKey"),
  );
  await documents.verify({
    id: slip.id,
    version: open.version,
    confirmed: true,
  });
  assert.equal(
    checkOf(await confirm(T1, "income"), "income").decision,
    "confirmed",
  );
});

test("a decision counts only for the evidence that was on screen", async () => {
  const { get, preparations, documents } = setup();
  const before = await get(T1);
  const { items } = await documents.list({ engagementId: T1, limit: 100 });
  const slip = items.find(
    ({ requirementKey }) => requirementKey === "t4_slips",
  );
  await documents.reopen({ id: slip.id, version: slip.version });
  await assert.rejects(
    preparations.decide({
      engagementId: T1,
      version: before.version,
      checkKey: "income",
      stamp: checkOf(before, "income").evidence.stamp,
      decision: "confirmed",
    }),
    failsWith("stale_record"),
  );
});

test("a flag needs a reason, an owner and a date, and is a task", async () => {
  const { get, flag, confirm, followUps } = setup();
  await assert.rejects(
    flag(T1, "income", { reason: "other" }),
    failsWith("validation_failed", "reason"),
  );
  await assert.rejects(
    flag(T1, "income", { dueOn: "2020-01-01" }),
    failsWith("validation_failed", "dueOn"),
  );
  await flag(T1, "income", { note: "Check box 14" });
  const tasks = async () =>
    (await followUps.list({ engagementId: T1 })).items.filter(
      ({ checkKey }) => checkKey,
    );
  const [task] = await tasks();
  assert.equal(task.task, "Correct: Income sources");
  assert.equal(task.ownerName, "Daniel K.");
  // Resolving it needs an explanation. Earlier decisions stay in the history.
  await assert.rejects(
    confirm(T1, "income"),
    failsWith("validation_failed", "resolution"),
  );
  await confirm(T1, "income", "Amount corrected");
  assert.equal((await tasks()).length, 0);
  const [last, first] = (await get(T1)).history;
  assert.deepEqual(
    [last.event, last.note, first.event, first.note],
    ["confirmed", "Amount corrected", "correction", "Check box 14"],
  );
  assert.ok(first.evidence.documents.length);
});

test("nobody reviews their own work", async () => {
  const { provider, step, finish } = setup();
  await assert.rejects(
    step("submit", T1, { reviewerId: "usr_daniel" }),
    failsWith("conflict"),
  );
  const ready = await finish(T1);
  assert.ok(ready.readyForReview);
  assert.deepEqual(
    ready.reviewers.map(({ id }) => id),
    ["usr_daniel"],
  );
  await assert.rejects(
    step("submit", T1, { reviewerId: "usr_maya" }),
    failsWith("validation_failed", "reviewerId"),
  );
  const sent = await step("submit", T1, { reviewerId: "usr_daniel" });
  assert.equal(sent.state, "in_review");
  assert.equal(sent.mayReview, false);
  const approve = { revision: 1, confirmed: true };
  await assert.rejects(step("approve", T1, approve), failsWith("forbidden"));
  provider.previewPerson("usr_daniel");
  const approved = await step("approve", T1, approve);
  assert.equal(approved.state, "awaiting_authorization");
  assert.equal(approved.approval.by, "Daniel K.");
});

test("returned work is a new revision that needs its own approval", async () => {
  const { provider, get, step, confirm } = setup();
  const back = await step("sendBack", GST, {
    checkKey: "sales",
    reason: "incorrect_period",
    dueOn: today,
  });
  assert.equal(back.state, "preparing");
  assert.equal(back.revision, 2);
  assert.equal(checkOf(back, "sales").decision, "correction");
  assert.match(checkOf(back, "summary").blockers[0], /revision 2/);
  // The other decisions still stand.
  assert.equal(checkOf(back, "account").decision, "confirmed");
  provider.previewPerson("usr_daniel");
  await confirm(GST, "sales", "Right period attached");
  await step("attachWorkingFile", GST);
  await confirm(GST, "summary");
  await step("submit", GST, { reviewerId: "usr_maya" });
  provider.previewPerson(null);
  await assert.rejects(
    step("approve", GST, { revision: 1, confirmed: true }),
    failsWith("stale_record"),
  );
  await step("approve", GST, { revision: 2, confirmed: true });
  assert.equal((await get(GST)).approval.revision, 2);
});

test("new evidence withdraws an approval", async () => {
  const { get, documents, engagements } = setup();
  assert.equal((await get(T2)).state, "awaiting_authorization");
  const { items } = await documents.list({ engagementId: T2, limit: 100 });
  const { id, version } = items.find(
    ({ requirementKey }) => requirementKey === "general_ledger",
  );
  await documents.reopen({ id, version });
  const after = await get(T2);
  assert.equal(after.state, "preparing");
  assert.equal(after.revision, 2);
  assert.equal(after.approval, null);
  assert.equal(checkOf(after, "statements").decision, "changed");
  assert.equal(checkOf(after, "previous").decision, "confirmed");
  assert.ok(after.history.some(({ event }) => event === "approved"));
  assert.equal(
    (await engagements.get({ id: T2 })).preparation.filingStatus,
    "not_filed",
  );
});

test("authorization is separate, and belongs to one revision", async () => {
  const { get, step, engagements, signatures } = setup();
  // Staff have no way to record an approval themselves.
  assert.ok(
    !("recordAuthorization" in createServices(() => ({})).preparations),
  );
  const { id, version } = await signatures.create({
    engagementId: T2,
    revision: 1,
    signerId: "cus_1024",
    method: "paper",
  });
  assert.equal((await get(T2)).state, "awaiting_authorization");
  const received = await signatures.recordPaper({
    id,
    version,
    pages: 2,
    location: "Tray A",
    signedOn: today,
  });
  // Receiving the paper is not checking it.
  assert.equal((await get(T2)).state, "awaiting_authorization");
  await signatures.verify({ id, version: received.version, confirmed: true });
  const { preparation, stage, closedAt } = await engagements.get({ id: T2 });
  assert.equal(preparation.state, "ready_to_file");
  assert.equal(preparation.filingStatus, "ready_to_file");
  // Ready is not filed, and the work is not completed by it.
  assert.deepEqual([stage, closedAt], ["in_progress", null]);
  const reopened = await step("sendBack", T2, {
    checkKey: "previous",
    reason: "mismatch",
    dueOn: today,
  });
  assert.equal(reopened.authorization, null);
  assert.equal((await get(T2)).filingStatus, "not_filed");
});

test("an approved GST/HST return waits for its filing requirement", async () => {
  const { get, step, signatures } = setup();
  const approved = await step("approve", GST, { revision: 1, confirmed: true });
  assert.equal(approved.state, "awaiting_authorization");
  assert.equal(approved.filingStatus, "not_filed");
  assert.equal(approved.filingGap, "no_form");
  for (const method of ["portal", "email", "paper"])
    await assert.rejects(
      signatures.create({
        engagementId: GST,
        revision: 1,
        signerId: "cus_1042",
        method,
      }),
      failsWith("conflict"),
    );
  assert.equal((await get(GST)).filingStatus, "not_filed");
});

test("bookkeeping ends with the approval and is never filed", async () => {
  const { provider, finish, step } = setup();
  await finish("eng_3213");
  await step("submit", "eng_3213", { reviewerId: "usr_daniel" });
  provider.previewPerson("usr_daniel");
  const done = await step("approve", "eng_3213", {
    revision: 1,
    confirmed: true,
  });
  assert.deepEqual(
    [done.state, done.filingStatus],
    ["approved", "not_applicable"],
  );
  assert.equal(done.filingGap, null);
});

test("other roles see the work and cannot decide on it", async () => {
  for (const role of ["reception", "document_reviewer"]) {
    const { provider, get, confirm, step } = setup();
    provider.previewRole(role);
    assert.equal((await get(T1)).checks.length, 6);
    await assert.rejects(confirm(T1, "income"), failsWith("forbidden"));
    await assert.rejects(
      step("approve", GST, { revision: 1, confirmed: true }),
      failsWith("forbidden"),
    );
  }
  const { provider, get } = setup();
  provider.openSession({ engagementId: T1, scope: "intake" });
  await assert.rejects(get(T1), failsWith("forbidden"));
});

test("a waiting or completed case cannot be decided", async () => {
  const { get, confirm } = setup();
  assert.equal((await get("eng_3214")).state, "preparing");
  await assert.rejects(confirm("eng_3214", "income"), failsWith("conflict"));
  const closed = await get("eng_3101");
  assert.deepEqual(
    [closed.state, closed.filingStatus],
    ["completed", "not_tracked"],
  );
});

test("lists and counts agree, and every case keeps its own work", async () => {
  const { preparations, dashboard, get, confirm } = setup();
  const counts = (await dashboard.getSummary()).preparations;
  for (const [view, count] of Object.entries(counts)) {
    const page = await preparations.list({ view });
    assert.equal(page.totalCount, count, view);
    assert.deepEqual(page.viewCounts, counts);
  }
  const other = await get(GST);
  await confirm(T1, "income");
  assert.deepEqual(await get(GST), other);
});
