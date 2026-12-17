import test from "node:test";
import assert from "node:assert/strict";
import { getToday, addDays, toInstant } from "../src/lib/dates.js";
import { staffRoles, reportViews, permissions } from "../src/lib/constants.js";
import { permissionLabels } from "../src/lib/labels.js";
import { reportCsv } from "../src/lib/workflow/reports.js";
import { tables } from "../src/mocks/data/index.js";
import { createMockProvider } from "../src/mocks/provider.js";
import {
  createServices,
  customerOperations,
} from "../src/services/create-services.js";

const selam = "cus_1042";
const other = "cus_1028";
const family = { customerId: selam, relativeId: other, kind: "parent" };
const company = {
  customerId: selam,
  organizationId: "org_027",
  role: "bookkeeper",
  scope: "upload",
};
const ids = ({ id, version }) => ({ id, version });
const denied = { code: "forbidden" };
const conflict = { code: "conflict" };
const invalid = { code: "validation_failed" };
const stale = { code: "stale_record" };
function setup(changes = {}) {
  const provider = createMockProvider(
    { latency: 0 },
    { ...tables, ...changes },
  );
  const customer = createServices(() => provider.customer, customerOperations);
  return { provider, customer, ...createServices(() => provider) };
}

test("one family pair, inverse labels, removal keeps people and leaves contact and portal access alone", async () => {
  const { relationships, customers, provider, customer, notes } = setup();
  const relatives = async (customerId) =>
    (await relationships.list({ customerId })).people;
  const before = await customers.get({ id: other });
  const link = await relationships.addFamily(family);
  assert.equal((await relatives(selam))[0].kind, "parent");
  assert.equal((await relatives(other))[0].kind, "child");
  assert.equal((await relatives(other))[0].authorized, false);
  await assert.rejects(relationships.addFamily(family), conflict);
  await assert.rejects(
    relationships.addFamily({
      ...family,
      customerId: other,
      relativeId: selam,
    }),
    conflict,
  );
  await assert.rejects(
    relationships.addFamily({ ...family, relativeId: selam }),
    conflict,
  );
  await assert.rejects(
    relationships.addFamily({ ...family, relativeId: "cus_1039" }),
    invalid,
  );
  await relationships.addFamily({
    customerId: other,
    relativeId: "cus_1040",
    kind: "sibling",
  });
  await relationships.addFamily({
    customerId: other,
    relativeId: "cus_1037",
    kind: "sibling",
  });
  await notes.create({
    customerId: selam,
    engagementId: "eng_3202",
    body: "Staff only",
  });
  provider.openPortal(other);
  assert.doesNotMatch(
    JSON.stringify(await customer.access.getHome()),
    /Selam|Liya|Elias|Staff only/,
  );
  await assert.rejects(customer.intake.get({ engagementId: "eng_3202" }), {
    code: "not_found",
  });
  await assert.rejects(
    customer.documentRequirements.list({ engagementId: "eng_3203" }),
    { code: "not_found" },
  );
  assert.equal(
    (await customers.get({ id: "cus_1037" })).contactRestricted,
    true,
  );
  await assert.rejects(
    relationships.removeFamily({ id: link.id, version: 3 }),
    stale,
  );
  await relationships.removeFamily(ids(link));
  for (const customerId of [selam, other])
    assert.ok(!(await relatives(customerId)).some((row) => row.id === link.id));
  assert.deepEqual(await customers.get({ id: other }), before);
  assert.equal(
    (await customers.get({ id: selam })).accessMode,
    "staff_assisted",
  );
});

test("only exact, current evidence verifies a membership and revocation consumes the proof", async () => {
  const { relationships, practice, provider, customer } = setup();
  const list = async () =>
    (await relationships.list({ customerId: selam })).organizations;
  const [director, pending] = await list();
  assert.equal(pending.access, "none");
  await assert.rejects(relationships.addMembership(company), conflict);
  const proofId = (await relationships.evidence({ id: pending.id })).items[0]
    .id;
  for (const wrong of ["letter_027_B", "director_1042", "unknown"])
    await assert.rejects(
      relationships.verify({ ...ids(pending), proofId: wrong }),
      denied,
    );
  await assert.rejects(
    relationships.verify({ ...ids(pending), proofId, scope: "services" }),
    invalid,
  );
  const approved = await relationships.verify({ ...ids(pending), proofId });
  assert.equal(approved.access, "upload");
  assert.equal(approved.mayStart, false);
  const firm = (await relationships.list({ customerId: "cus_1039" })).company;
  assert.equal(
    firm.members.find((m) => m.customer.id === selam).access,
    "upload",
  );
  provider.openPortal("cus_1039");
  assert.doesNotMatch(
    JSON.stringify(await customer.access.getHome()),
    /Selam|letter_027/,
  );
  await assert.rejects(relationships.revoke(ids(pending)), stale);
  await relationships.revoke(ids(approved));
  assert.deepEqual((await list())[0], director);
  assert.equal((await list())[1].access, "none");
  const again = await relationships.addMembership(company);
  await assert.rejects(
    relationships.verify({ ...ids(again), proofId }),
    denied,
  );
  assert.equal((await relationships.evidence(again)).items.length, 0);
  const history = (await practice.activity({ search: pending.id })).items;
  assert.deepEqual(
    history.map((row) => row.action),
    ["company_revoked", "company_verified"],
  );
  assert.ok(
    history.every(
      (row) =>
        row.actorId === "usr_maya" && row.at && row.changes.proofId === proofId,
    ),
  );
});

test("expired, mismatched, revoked or missing proof gives no authority", async () => {
  for (const change of [
    { expiresOn: addDays(getToday(), -1) },
    { scope: "summaries" },
    { role: "director" },
    { revokedAt: new Date().toISOString() },
    { organizationId: "org_031" },
  ]) {
    const proofs = tables.proofs.map((item) =>
      item.id === "letter_027_A" ? { ...item, ...change } : item,
    );
    const { relationships } = setup({ proofs });
    await assert.rejects(
      relationships.verify({
        id: "mem_4",
        version: 1,
        proofId: "letter_027_A",
      }),
      denied,
    );
  }
  const { relationships } = setup({ proofs: [] });
  assert.equal(
    (await relationships.list({ customerId: selam })).organizations[0].mayStart,
    false,
  );
});

test("revoking a director blocks existing company links and intake without touching personal work", async () => {
  const { relationships, engagements, guestLinks, customer, intake } = setup();
  const created = await engagements.create({
    customerId: selam,
    organizationId: "org_018",
    service: "corporate_t2",
    taxYear: 2026,
    periodStart: "2025-04-01",
    periodEnd: "2026-03-31",
    intakeChannel: "walk_in",
  });
  const link = await guestLinks.create({
    scope: "status",
    engagementId: created.id,
  });
  await customer.access.openLink({ token: link.token });
  await relationships.revoke({ id: "mem_1", version: 1 });
  await assert.rejects(customer.access.getLink(), denied);
  await assert.rejects(intake.get({ engagementId: created.id }), denied);
  await intake.get({ engagementId: "eng_3202" });
});

test("case reports count unique cases across pages, with identical charts, CSV and allocated payments", async () => {
  const { reports, practice, notes, followUps } = setup();
  const query = { period: "all" };
  const before = await reports.list(query);
  const caseRef = { customerId: selam, engagementId: "eng_3225" };
  await notes.create({ ...caseRef, body: "Private contribution" });
  await followUps.create({
    ...caseRef,
    dueOn: getToday(),
    task: "Check private contribution",
  });
  assert.deepEqual((await reports.list(query)).summary, before.summary);
  assert.equal(before.totalCount, tables.engagements.length);
  const sum = (values) => Object.values(values).reduce((a, b) => a + b, 0);
  assert.equal(
    before.summary.collected,
    sum(
      tables.payments.flatMap((p) => p.allocations.map((a) => a.amountCents)),
    ),
  );
  for (const view of reportViews) {
    const filters = { ...query, view, accessMode: "staff_assisted" };
    const rows = [];
    let cursor = null;
    do {
      const result = await reports.list({ ...filters, limit: 3, cursor });
      assert.equal(sum(result.byService), result.totalCount);
      assert.equal(result.byAccess.staff_assisted, result.totalCount);
      rows.push(...result.items);
      cursor = result.nextCursor;
    } while (cursor);
    const { count, csv } = await reports.exportCsv(filters);
    assert.equal(count, new Set(rows.map((item) => item.id)).size);
    assert.deepEqual(
      csv.match(/E-\d+/g) ?? [],
      rows.map((item) => item.reference),
    );
    assert.doesNotMatch(
      csv,
      /WT-|cus_|eng_|Private|example.com|Selam|Guest link/,
    );
    assert.ok(
      csv
        .trim()
        .split("\r\n")
        .every((line) => /^"[^"]*"(,"[^"]*"){5}$/.test(line)),
    );
  }
  assert.equal(
    (await practice.activity({ search: "exported" })).totalCount,
    reportViews.length,
  );
  await assert.rejects(reports.exportCsv({ limit: 1 }), invalid);
  await assert.rejects(reports.list({ service: "fake" }), invalid);
  const paid = await reports.list({
    view: "collected",
    service: "corporate_t2",
    period: "all",
  });
  assert.equal(
    paid.items.find((item) => item.id === "eng_3216").collectedCents,
    25000,
  );
});

test("the report range includes local midnight on the first day, excludes earlier and future dates", async () => {
  const start = toInstant(addDays(getToday(), -6), "00:00");
  const engagements = tables.engagements.slice(0, 3).map((item, index) => ({
    ...item,
    openedAt: [
      start,
      new Date(Date.parse(start) - 1).toISOString(),
      toInstant(addDays(getToday(), 1), "00:00"),
    ][index],
  }));
  const { reports } = setup({ engagements });
  const { items } = await reports.list({ period: 7 });
  assert.deepEqual(
    items.map((item) => item.id),
    [engagements[0].id],
  );
  assert.equal(
    getToday(new Date(start), "America/Vancouver"),
    addDays(getToday(), -7),
  );
});

test("CSV escapes delimiters, quotes and spreadsheet formula prefixes", () => {
  for (const prefix of ["=", "+", "-", "@", "\t=", " \r+"]) {
    const csv = reportCsv([
      {
        reference: prefix + 'test,"x"',
        collectedCents: 0,
        service: "form",
        accessMode: "guest",
        status: "review",
      },
    ]);
    assert.match(csv.split("\r\n")[1], /^"'\s*[=+@-]test,""x""",/);
  }
});

const update = {
  id: "usr_daniel",
  active: false,
  role: "tax_preparer",
  version: 1,
  reason: "Seasonal leave",
};
test("team matrix mirrors the role preview and restricted operations check every role", async () => {
  const { practice, provider, currentUser, reports, relationships } = setup();
  const { policy } = await practice.team();
  for (const code of permissions) assert.ok(permissionLabels[code], code);
  const retry = { idempotencyKey: "same-request" };
  await reports.exportCsv({}, retry);
  for (const role of staffRoles) {
    provider.previewRole(role);
    const actual = (await currentUser.get()).permissions;
    assert.deepEqual(
      policy.find((row) => row.role === role).permissions,
      actual,
    );
    assert.equal(actual.includes("billing.manage"), role === "business_admin");
    if (role === "business_admin") continue;
    for (const action of [
      practice.team,
      practice.office,
      practice.activity,
      practice.updateOffice,
      practice.updateStaff,
      reports.list,
      reports.exportCsv,
      relationships.verify,
      relationships.revoke,
      relationships.addMembership,
      relationships.evidence,
      relationships.organizations,
    ])
      await assert.rejects(action({}, retry), denied);
    if (role === "reception") assert.ok(!actual.includes("documents.receive"));
    if (role !== "tax_preparer")
      await assert.rejects(relationships.addFamily(family), denied);
    else await relationships.addFamily(family);
  }
});

test("staff cannot lock themselves out or suspend the last administrator, even in preview", async () => {
  const { provider, practice } = setup();
  const admin = { ...update, id: "usr_maya" };
  await assert.rejects(practice.updateStaff(admin), denied);
  provider.previewPerson("usr_daniel");
  provider.previewRole("business_admin");
  await assert.rejects(practice.updateStaff(admin), conflict);
  await assert.rejects(
    practice.updateStaff({ ...admin, active: true }),
    conflict,
  );
  assert.equal((await practice.activity()).totalCount, 0);
});

test("staff changes require a reason, preserve assignments and deny suspended staff", async () => {
  const { practice, provider, currentUser, engagements } = setup();
  await assert.rejects(
    practice.updateStaff({ ...update, reason: "  " }),
    invalid,
  );
  const retry = { idempotencyKey: "once" };
  const saved = await practice.updateStaff(update, retry);
  assert.deepEqual(await practice.updateStaff(update, retry), saved);
  await assert.rejects(practice.updateStaff(update), stale);
  assert.throws(() => provider.previewPerson(update.id), denied);
  assert.equal((await engagements.get({ id: "eng_3203" })).owner.id, update.id);
  assert.equal((await practice.activity({ search: "Seasonal" })).totalCount, 1);
  await practice.updateStaff({
    ...update,
    active: true,
    role: "reception",
    version: saved.version,
  });
  provider.previewPerson(update.id);
  assert.deepEqual((await currentUser.get()).roles, ["reception"]);
  await assert.rejects(practice.team(), denied);
});

test("office settings preserve preferences, limit activity detail and reject stale writes", async () => {
  const { practice, customers, currentUser } = setup();
  const office = await practice.office();
  const change = {
    ...office,
    language: "fr",
    phone: "416-555-0171",
    zone: "America/Vancouver",
    reason: "Seasonal office",
  };
  await assert.rejects(
    practice.updateOffice({ ...change, reason: "" }),
    invalid,
  );
  await practice.updateOffice(change);
  await assert.rejects(practice.updateOffice(change), stale);
  assert.equal((await currentUser.get()).defaultLanguage, "fr");
  assert.equal((await customers.get({ id: selam })).preferredLanguage, "am");
  const person = await customers.create({
    displayName: "Ada Sample",
    accessMode: "staff_assisted",
    preferredChannel: "phone",
  });
  assert.equal(person.preferredLanguage, "fr");
  const events = await practice.activity({ search: "Seasonal office" });
  assert.equal(events.totalCount, 1);
  assert.doesNotMatch(JSON.stringify(events), /555-0171|Vancouver/);
  assert.ok(events.items[0].changes.fields.includes("phone"));
});

test("a revoked guest link cannot retrieve a cached upload receipt", async () => {
  const { guestLinks, customer } = setup();
  const issued = await guestLinks.create({
    scope: "upload",
    engagementId: "eng_3202",
    requirementKey: "investment_slips",
  });
  const retry = { idempotencyKey: "guest-retry" };
  await customer.access.openLink({ token: issued.token });
  await customer.access.uploadToLink({}, retry);
  // Using the link changed it, so staff revoke the current version.
  const { items } = await guestLinks.list({ engagementId: "eng_3202" });
  const used = items.find(({ id }) => id === issued.id);
  assert.equal(used.state, "used");
  await guestLinks.revoke(ids(used));
  await assert.rejects(customer.access.uploadToLink({}, retry), {
    code: "guest_link_expired",
  });
});
