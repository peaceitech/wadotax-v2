import assert from "node:assert/strict";
import { test } from "node:test";
import { createMockProvider } from "../src/mocks/provider.js";
import { createServices } from "../src/services/create-services.js";
import { findSharedDetails, toPhone } from "../src/lib/workflow/contact.js";
import { findDuplicate } from "../src/lib/workflow/engagements.js";

function setup(role) {
  const provider = createMockProvider({ latency: 0 });
  if (role) provider.previewRole(role);
  return { ...createServices(() => provider), provider };
}
const failsWith = (code, fields) => (error) => {
  assert.equal(error.code, code);
  if (fields) assert.deepEqual(Object.keys(error.fields), fields);
  return true;
};
const person = {
  displayName: "Ada Sample",
  phone: "416-555-0172",
  preferredChannel: "phone",
  accessMode: "staff_assisted",
};
const t2 = {
  customerId: "cus_1042",
  organizationId: "org_018",
  service: "corporate_t2",
  taxYear: 2026,
  periodStart: "2025-04-01",
  periodEnd: "2026-03-31",
  intakeChannel: "walk_in",
};

test("phone numbers are read in the ways people write them", () => {
  for (const text of ["(416) 555-0172", "416 555 0172", "+1 416.555.0172"])
    assert.equal(toPhone(text), "416-555-0172");
  // Anything else is left for the schema to explain.
  for (const text of ["555-0172", "416-555-0172 ext 2", ""])
    assert.equal(toPhone(text), text);
});

test("a match says what is shared, and an empty field is never shared", () => {
  const customer = { displayName: "Ada Sample", phone: null, email: null };
  assert.deepEqual(
    findSharedDetails(
      { displayName: " ada  SAMPLE ", phone: null, email: "" },
      customer,
    ),
    ["displayName"],
  );
  assert.deepEqual(findSharedDetails({ displayName: "" }, customer), []);
});

test("possible matches are masked", async () => {
  const { customers } = setup();
  const { items } = await customers.findMatches({
    displayName: "Someone Else",
    phone: "416-555-0142",
  });
  assert.equal(items.length, 1);
  assert.deepEqual(items[0].matchedOn, ["phone"]);
  assert.ok(!("phone" in items[0]) && !("email" in items[0]));
});

test("a relative can share a phone once staff have compared them", async () => {
  const { customers } = setup();
  const shared = { ...person, phone: "416-555-0142" };
  await assert.rejects(
    customers.create({ ...shared, reviewedMatches: [] }),
    failsWith("conflict", ["matches"]),
  );
  const saved = await customers.create({
    ...shared,
    reviewedMatches: ["cus_1042"],
  });
  assert.equal(saved.phone, "416-555-0142");
  assert.ok(!("reviewedMatches" in saved));
  // The next person with that phone has two people to be compared with.
  await assert.rejects(
    customers.create({ ...shared, reviewedMatches: ["cus_1042"] }),
    failsWith("conflict", ["matches"]),
  );
});

test("registering someone verifies nothing and gives no consent", async () => {
  const { customers } = setup();
  for (const accessMode of ["staff_assisted", "guest", "registered"]) {
    const saved = await customers.create({ ...person, accessMode });
    assert.equal(saved.accessMode, accessMode);
    assert.equal(saved.identityVerified, false);
    assert.equal(saved.contactVerified, false);
    assert.ok(
      Object.values(saved.consents).every((state) => state === "unknown"),
    );
  }
});

test("a T2 for a person needs a company they may act for", async () => {
  const { engagements } = setup();
  const saved = await engagements.create(t2);
  assert.equal(saved.organization.reference, "ORG-018");
  assert.equal(saved.customer.id, "cus_1042");
  const refused = failsWith("validation_failed", ["organizationId"]);
  // Linked but not verified, not linked at all, and unknown.
  await assert.rejects(
    engagements.create({
      ...t2,
      customerId: "cus_1041",
      organizationId: "org_027",
    }),
    refused,
  );
  for (const organizationId of ["org_031", "org_999"])
    await assert.rejects(
      engagements.create({ ...t2, organizationId }),
      refused,
    );
  // Verified, but the company has a customer record of its own.
  await assert.rejects(
    engagements.create({
      ...t2,
      customerId: "cus_1021",
      organizationId: "org_027",
    }),
    refused,
  );
  // A T1 is never for a company.
  await assert.rejects(
    engagements.create({
      ...t2,
      service: "personal_t1",
      periodStart: null,
      periodEnd: null,
    }),
    refused,
  );
});

test("two companies may share fiscal dates, and one may not repeat them", async () => {
  const { engagements } = setup();
  await engagements.create(t2);
  await assert.rejects(
    engagements.create(t2),
    failsWith("conflict", ["periodStart"]),
  );
  const own = { ...t2, customerId: "cus_1039", organizationId: null };
  const saved = await engagements.create(own);
  assert.equal(saved.organization.reference, "ORG-027");
  // The person's own GST/HST is separate from the company's.
  const gst = { ...t2, service: "gst_hst" };
  await engagements.create(gst);
  await engagements.create({ ...gst, organizationId: null });
  await assert.rejects(
    engagements.create(gst),
    failsWith("conflict", ["periodStart"]),
  );
});

test("another person's work for the same company is not described", () => {
  const work = { ...t2, id: "eng_1", customerId: "cus_other" };
  assert.equal(findDuplicate([work], t2).id, "eng_1");
  assert.equal(
    findDuplicate([{ ...work, organizationId: null }], t2),
    undefined,
  );
});

test("a new company gets its own organization", async () => {
  const { customers, engagements, relationships } = setup();
  const company = await customers.create({
    ...person,
    displayName: "Sample Bakery Ltd.",
    type: "corporation",
  });
  const { company: own } = await relationships.list({ customerId: company.id });
  assert.equal(own.reference, "ORG-032");
  const saved = await engagements.create({
    ...t2,
    customerId: company.id,
    organizationId: null,
  });
  assert.equal(saved.organizationId, own.id);
});

test("reception can start work but not give it away or rush it", async () => {
  const { engagements, customers } = setup("reception");
  const { id: customerId } = await customers.create(person);
  const work = {
    customerId,
    service: "form",
    taxYear: 2026,
    intakeChannel: "walk_in",
  };
  await engagements.create({ ...work, assignedTo: "usr_maya" });
  await engagements.create({ ...work, assignedTo: null });
  await assert.rejects(
    engagements.create({ ...work, assignedTo: "usr_nora" }),
    failsWith("forbidden"),
  );
  await assert.rejects(
    engagements.create({ ...work, priority: "urgent" }),
    failsWith("forbidden"),
  );
  // A CRA notice has a deadline, so anyone may mark it urgent.
  await engagements.create({
    ...work,
    service: "cra_letter",
    priority: "urgent",
  });
});

test("a reviewer can neither register nor start work", async () => {
  const { engagements, customers } = setup("document_reviewer");
  await assert.rejects(customers.create(person), failsWith("forbidden"));
  await assert.rejects(customers.findMatches(person), failsWith("forbidden"));
  await assert.rejects(engagements.create(t2), failsWith("forbidden"));
});

test("a repeated registration returns the first customer", async () => {
  const { customers } = setup();
  const options = { idempotencyKey: "one" };
  const input = { ...person, reviewedMatches: [] };
  const first = await customers.create(input, options);
  assert.deepEqual(await customers.create(input, options), first);
});
