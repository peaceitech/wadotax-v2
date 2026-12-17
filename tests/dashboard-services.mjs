// Dashboard, work queue and current user, through the mock server.
import test from "node:test";
import assert from "node:assert/strict";
import {
  accessModes,
  dashboardMetrics,
  serviceTypes,
  workViews,
} from "../src/lib/constants.js";
import { createMockProvider } from "../src/mocks/provider.js";
import { createServices } from "../src/services/create-services.js";

const setup = () => {
  const provider = createMockProvider({ latency: 0 });
  return createServices(() => provider);
};
const failsWith = (code, fields) => (error) => {
  assert.equal(error.code, code);
  if (fields) assert.deepEqual(Object.keys(error.fields).sort(), fields);
  return true;
};

async function expectReconciled({ dashboard, engagements }) {
  const summary = await dashboard.getSummary();
  const trends = await dashboard.getTrends();
  const total = async (query) =>
    (await engagements.list({ limit: 1, ...query })).totalCount;
  for (const view of workViews)
    assert.equal(summary.views[view], await total({ view }), view);
  for (const view of dashboardMetrics) {
    const metric = summary.metrics[view];
    assert.equal(metric.count, await total({ view }), view);
    assert.equal(metric.assignedToMe, await total({ view, scope: "my_tasks" }));
    assert.equal(metric.dueToday, await total({ view, scope: "due_today" }));
    assert.equal(metric.overdue, await total({ view, due: "overdue" }));
    assert.equal(
      metric.staffAssisted,
      await total({ view, accessMode: "staff_assisted" }),
    );
    assert.equal(trends.metrics[view].length, 60);
    assert.deepEqual(trends.metrics[view].at(-1), {
      date: summary.asOf,
      value: metric.count,
    });
  }
  for (const service of serviceTypes)
    assert.equal(summary.byService[service], await total({ service }), service);
  for (const accessMode of accessModes)
    assert.equal(summary.byAccessMode[accessMode], await total({ accessMode }));
  const sum = (counts) => Object.values(counts).reduce((a, b) => a + b);
  assert.equal(sum(summary.byService), summary.views.all);
  assert.equal(sum(summary.byAccessMode), summary.views.all);
  return summary;
}

test("every dashboard number matches the list it opens", async () => {
  const { metrics, views } = await expectReconciled(setup());
  assert.equal(views.all, 29);
  assert.deepEqual(
    dashboardMetrics.map((view) => metrics[view].count),
    [24, 5, 6, 3],
  );
  assert.equal(views.alerts, 3);
});

test("the numbers still match after staff make changes", async () => {
  const services = setup();
  const before = await services.dashboard.getSummary();
  const inquiry = await services.engagements.get({ id: "eng_3206" });
  await services.engagements.update({
    id: inquiry.id,
    version: inquiry.version,
    stage: "open",
    priority: "urgent",
    assignedTo: "usr_nora",
  });
  await services.engagements.create({
    customerId: "cus_1033",
    service: "cra_letter",
    taxYear: 2026,
    intakeChannel: "phone",
    assignedTo: "usr_maya",
    dueOn: before.asOf,
  });
  const after = await expectReconciled(services);
  const change = (view) => after.views[view] - before.views[view];
  assert.equal(change("all"), 1);
  assert.equal(change("active"), 2);
  assert.equal(change("inquiries"), -1);
  assert.equal(change("urgent"), 1);
  assert.equal(change("my_tasks"), 0);
});

test("the queue puts urgent and overdue work first", async () => {
  const { engagements } = setup();
  const { items } = await engagements.list({ limit: 100 });
  assert.deepEqual(
    items.slice(0, 3).map(({ priority }) => priority),
    ["urgent", "urgent", "urgent"],
  );
  assert.equal(items[0].id, "eng_3201");
  const rest = items.slice(3).map(({ dueOn }) => dueOn);
  assert.deepEqual(rest, [...rest].sort());
});

test("tab counts follow the filters, not the open tab", async () => {
  const { engagements } = setup();
  const filters = { service: "personal_t1" };
  const all = await engagements.list(filters);
  const mine = await engagements.list({ ...filters, scope: "my_tasks" });
  assert.deepEqual(mine.scopeCounts, all.scopeCounts);
  assert.equal(mine.totalCount, all.scopeCounts.my_tasks);
  assert.ok(mine.items.every(({ owner }) => owner.id === "usr_maya"));
});

test("a customer has one T1 per tax year", async () => {
  const { engagements } = setup();
  const create = (values) =>
    engagements.create({
      customerId: "cus_1042",
      service: "personal_t1",
      intakeChannel: "phone",
      ...values,
    });
  await assert.rejects(
    create({ taxYear: 2025 }),
    failsWith("conflict", ["taxYear"]),
  );
  // A closed T1 counts too.
  await assert.rejects(create({ taxYear: 2024 }), failsWith("conflict"));
  assert.equal((await create({ taxYear: 2021 })).status, "intake");
});

test("T2 needs a corporation and a fiscal period of its own", async () => {
  const { engagements } = setup();
  const create = (customerId, periodStart, periodEnd) =>
    engagements.create({
      customerId,
      service: "corporate_t2",
      taxYear: 2026,
      periodStart,
      periodEnd,
      intakeChannel: "email",
    });
  await assert.rejects(
    create("cus_1042", "2026-01-01", "2026-12-31"),
    failsWith("validation_failed", ["service"]),
  );
  await assert.rejects(
    create("cus_1039", "2025-07-01", "2026-06-30"),
    failsWith("conflict", ["periodStart"]),
  );
  await assert.rejects(
    create("cus_1039", "2026-07-01", null),
    failsWith("validation_failed", ["periodEnd"]),
  );
  // A short fiscal period in the same year is a separate return.
  await create("cus_1039", "2026-07-01", "2026-12-31");
});

test("CRA letters can repeat", async () => {
  const { engagements } = setup();
  for (let count = 0; count < 2; count++)
    await engagements.create({
      customerId: "cus_1037",
      service: "cra_letter",
      taxYear: 2026,
      intakeChannel: "phone",
    });
  assert.equal(
    (await engagements.list({ customerId: "cus_1037" })).totalCount,
    3,
  );
});

test("preparation cannot start before the work is ready", async () => {
  const { engagements } = setup();
  const start = (id) =>
    engagements.update({ id, version: 1, stage: "in_progress" });
  await assert.rejects(
    start("eng_3203"),
    failsWith("validation_failed", ["stage"]),
  );
  assert.equal((await start("eng_3205")).status, "in_progress");
});

test("staff can change their profile but not their role or email", async () => {
  const { currentUser, staffUsers, engagements } = setup();
  const me = await currentUser.get();
  const updated = await currentUser.update({
    version: me.version,
    displayName: " Maya B. ",
    workPhone: "416-555-0100",
  });
  assert.equal(updated.displayName, "Maya B.");
  assert.equal(
    (await engagements.get({ id: "eng_3202" })).owner.displayName,
    "Maya B.",
  );
  for (const change of [
    { roles: ["business_admin"] },
    { email: "other@example.com" },
  ])
    await assert.rejects(
      currentUser.update({ version: updated.version, ...change }),
      failsWith("validation_failed"),
    );
  await assert.rejects(
    currentUser.update({
      version: updated.version,
      displayName: " ",
      workPhone: "123",
      photoUrl: "https://example.com/photo.png",
    }),
    failsWith("validation_failed", ["displayName", "photoUrl", "workPhone"]),
  );
  const { items } = await staffUsers.list();
  assert.ok(items.every((user) => !("email" in user) && !("photoUrl" in user)));
});
