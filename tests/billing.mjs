// Money, invoices and payments, and their independence from the case.
import test from "node:test";
import assert from "node:assert/strict";
import { addDays, getToday } from "../src/lib/dates.js";
import { formatMoney, parseMoney, toAmountText } from "../src/lib/money.js";
import {
  getInvoiceStatus,
  getInvoiceTotals,
} from "../src/lib/workflow/billing.js";
import { createMockProvider } from "../src/mocks/provider.js";
import { createServices } from "../src/services/create-services.js";

const today = getToday();
const PARTIAL = "inv_3225"; // 90.40, of which 40.00 is paid.
const engagementId = "eng_3202"; // Selam's T1, which has a draft.

const failsWith =
  (code, ...fields) =>
  (error) => {
    assert.equal(error.code, code);
    if (fields.length) assert.deepEqual(Object.keys(error.fields), fields);
    return true;
  };
function setup(role) {
  const provider = createMockProvider({ latency: 0 });
  if (role) provider.previewRole(role);
  return { provider, ...createServices(() => provider) };
}
const line = (unitCents, quantity = 1) => ({
  description: "Service",
  quantity,
  unitCents,
});
const totals = (taxMode, taxRate, ...lines) =>
  Object.values(getInvoiceTotals({ lines, taxMode, taxRate }));
const pay = (invoice, values) => ({
  id: invoice.id,
  version: invoice.version,
  amountCents: 1000,
  method: "e_transfer",
  reference: "TEST-1",
  receivedOn: today,
  ...values,
});

test("typed amounts become exact cents", () => {
  for (const [text, cents] of [
    ["1.15", 115],
    ["$40", 4000],
    ["1,250.5", 125050],
    [" 0.07 ", 7],
    ["", null],
    ["1.005", null],
    ["-5", null],
    ["1e3", null],
    ["12,50", null],
  ])
    assert.equal(parseMoney(text), cents, text);
  assert.equal(toAmountText(125005), "1250.05");
  assert.equal(formatMoney(176845), "$1,768.45");
});

test("tax is added or included without losing a cent", () => {
  assert.deepEqual(
    totals("added", 130000, line(7500), line(2500)),
    [10000, 1300, 11300],
  );
  assert.deepEqual(
    totals("included", 130000, line(11300)),
    [10000, 1300, 11300],
  );
  assert.deepEqual(totals("none", 130000, line(333, 3)), [999, 0, 999]);
  // Half a cent rounds up, once for the invoice and not for each line.
  assert.deepEqual(totals("added", 130000, line(50)), [50, 7, 57]);
  assert.deepEqual(totals("added", 130000, line(50), line(50)), [100, 13, 113]);
  assert.deepEqual(totals("added", 149750, line(10000)), [10000, 1498, 11498]);
  // The largest invoice is still exact.
  const [subtotal, tax, total] = totals(
    "included",
    130000,
    ...Array.from({ length: 50 }, () => line(100_000_00, 999)),
  );
  assert.equal(subtotal + tax, total);
  assert.equal(total, 499_500_000_000);
});

test("the status follows the balance and the due date", () => {
  const status = (values) =>
    getInvoiceStatus(
      {
        state: "issued",
        dueOn: today,
        totalCents: 100,
        paidCents: 0,
        ...values,
      },
      today,
    );
  const late = { dueOn: addDays(today, -1) };
  assert.equal(status({}), "unpaid");
  assert.equal(status({ paidCents: 40 }), "partial");
  assert.equal(status({ paidCents: 40, ...late }), "overdue");
  assert.equal(status({ paidCents: 100, ...late }), "paid");
  assert.equal(status({ state: "draft", ...late }), "draft");
});

test("totals agree with the invoices, and leave drafts out", async () => {
  const { invoices, payments } = setup();
  const { items } = await invoices.list({ limit: 100 });
  const summary = await invoices.getSummary();
  const sum = (list, key) => list.reduce((total, item) => total + item[key], 0);
  const issued = items.filter(({ status }) => status !== "draft");
  assert.equal(summary.drafts, items.length - issued.length);
  assert.equal(summary.invoicedCents, sum(issued, "totalCents"));
  assert.equal(
    summary.outstandingCents,
    summary.invoicedCents - summary.receivedCents,
  );
  const paid = await payments.list({ limit: 100 });
  assert.equal(sum(paid.items, "amountCents"), summary.receivedCents);
  for (const { status, balanceCents } of items)
    if (["draft", "paid"].includes(status)) assert.equal(balanceCents, 0);
});

test("lists search, filter, sort and page", async () => {
  const { invoices } = setup();
  const first = await invoices.list({ limit: 5 });
  assert.equal(first.items.length, 5);
  const next = await invoices.list({ limit: 5, cursor: first.nextCursor });
  assert.ok(
    !next.items.some(({ id }) => first.items.some((item) => item.id === id)),
  );
  const open = await invoices.list({ status: "outstanding", sort: "balance" });
  assert.equal(open.totalCount, 4);
  const balances = open.items.map(({ balanceCents }) => balanceCents);
  assert.deepEqual(
    balances,
    balances.toSorted((a, b) => b - a),
  );
  const found = await invoices.list({ search: "e-3225" });
  assert.deepEqual(
    found.items.map(({ id }) => id),
    [PARTIAL],
  );
});

test("a draft can be incomplete, and an issued invoice never changes", async () => {
  const { invoices, engagements } = setup();
  const draft = await invoices.create({
    engagementId,
    dueOn: null,
    taxMode: "included",
    lines: [],
  });
  assert.equal(draft.status, "draft");
  const before = await invoices.getSummary();
  const issue = ({ id, version }) =>
    invoices.issue({ id, version, confirmed: true });
  await assert.rejects(issue(draft), failsWith("validation_failed", "lines"));
  const values = { taxMode: "included", lines: [line(11300)] };
  const priced = await invoices.update({
    id: draft.id,
    version: draft.version,
    dueOn: null,
    ...values,
  });
  await assert.rejects(issue(priced), failsWith("validation_failed", "dueOn"));
  const dated = await invoices.update({
    id: draft.id,
    version: priced.version,
    dueOn: today,
    ...values,
  });
  // Someone with the older draft cannot issue it.
  await assert.rejects(issue(priced), failsWith("stale_record"));
  const issued = await issue(dated);
  assert.deepEqual(
    [issued.status, issued.totalCents, issued.taxCents, issued.issuedOn],
    ["unpaid", 11300, 1300, today],
  );
  assert.equal(
    (await invoices.getSummary()).invoicedCents,
    before.invoicedCents + 11300,
  );
  await assert.rejects(
    invoices.update({
      id: issued.id,
      version: issued.version,
      dueOn: today,
      ...values,
    }),
    failsWith("conflict"),
  );
  assert.equal(
    (await engagements.get({ id: engagementId })).status,
    (await setup().engagements.get({ id: engagementId })).status,
  );
});

test("a bad line names its field", async () => {
  const { invoices } = setup();
  const create = (item) =>
    invoices.create({
      engagementId,
      dueOn: today,
      taxMode: "added",
      lines: [line(100), { ...line(100), ...item }],
    });
  for (const [values, field] of [
    [{ description: " " }, "description"],
    [{ quantity: null }, "quantity"],
    [{ quantity: 1.5 }, "quantity"],
    [{ unitCents: null }, "unitCents"],
    [{ unitCents: -1 }, "unitCents"],
  ])
    await assert.rejects(
      create(values),
      failsWith("validation_failed", `lines.1.${field}`),
    );
});

test("payments are partial or full, and never more than the balance", async () => {
  const { invoices } = setup();
  const invoice = await invoices.get({ id: PARTIAL });
  assert.deepEqual([invoice.status, invoice.balanceCents], ["partial", 5040]);
  await assert.rejects(
    invoices.recordPayment(pay(invoice, { amountCents: 5041 })),
    failsWith("validation_failed", "amountCents"),
  );
  await assert.rejects(
    invoices.recordPayment(pay(invoice, { amountCents: 10.5 })),
    failsWith("validation_failed", "amountCents"),
  );
  await assert.rejects(
    invoices.recordPayment(pay(invoice, { receivedOn: addDays(today, 1) })),
    failsWith("validation_failed", "receivedOn"),
  );
  await assert.rejects(
    invoices.recordPayment(pay(invoice, { reference: "" })),
    failsWith("validation_failed", "reference"),
  );
  const some = await invoices.recordPayment(pay(invoice));
  assert.deepEqual([some.status, some.balanceCents], ["partial", 4040]);
  const all = await invoices.recordPayment(
    pay(some, { amountCents: 4040, method: "cash", reference: "" }),
  );
  assert.deepEqual([all.status, all.balanceCents], ["paid", 0]);
  assert.equal(all.payments.length, 3);
});

test("the same money is never recorded twice", async () => {
  const { invoices } = setup();
  const invoice = await invoices.get({ id: PARTIAL });
  const key = { idempotencyKey: "one" };
  const saved = await invoices.recordPayment(pay(invoice), key);
  // A repeated request, and a second person on the older balance.
  assert.deepEqual(await invoices.recordPayment(pay(invoice), key), saved);
  await assert.rejects(
    invoices.recordPayment(pay(invoice, { reference: "TEST-2" })),
    failsWith("stale_record"),
  );
  await assert.rejects(
    invoices.recordPayment(pay(saved, { reference: "test- 1" })),
    failsWith("validation_failed", "reference"),
  );
  // Another method has its own references.
  const other = await invoices.recordPayment(pay(saved, { method: "cheque" }));
  assert.equal(other.paidCents, 6000);
});

test("billing and filing never move each other", async () => {
  const { invoices, engagements, preparations, signatures } = setup();
  const state = async (id) => {
    const { stage, status, version, preparation } = await engagements.get({
      id,
    });
    return { stage, status, version, preparation };
  };
  const before = await state("eng_3225");
  const invoice = await invoices.get({ id: PARTIAL });
  await invoices.recordPayment(pay(invoice, { amountCents: 5040 }));
  assert.deepEqual(await state("eng_3225"), before);

  // An overdue invoice does not stop the authorization.
  const late = await invoices.get({ id: "inv_3216" });
  assert.equal(late.status, "overdue");
  const request = await signatures.create({
    engagementId: "eng_3216",
    revision: 1,
    signerId: "cus_1024",
    method: "paper",
  });
  const signed = await signatures.recordPaper({
    id: request.id,
    version: request.version,
    pages: 2,
    location: "Tray A",
    signedOn: today,
  });
  await signatures.verify({
    id: signed.id,
    version: signed.version,
    confirmed: true,
  });
  const ready = await preparations.get({ engagementId: "eng_3216" });
  assert.equal(ready.state, "ready_to_file");
  assert.deepEqual(await invoices.get({ id: "inv_3216" }), late);
});

test("a new case gets its own invoice number", async () => {
  const { invoices, engagements } = setup();
  await invoices.create({
    engagementId,
    dueOn: today,
    taxMode: "added",
    lines: [line(100)],
  });
  const opened = await engagements.create({
    customerId: "cus_1042",
    service: "form",
    taxYear: 2026,
    intakeChannel: "phone",
  });
  const { items } = await invoices.list({ limit: 100 });
  assert.ok(items.some((item) => item.engagementId === opened.id));
  assert.equal(
    new Set(items.map(({ reference }) => reference)).size,
    items.length,
  );
});

test("only an admin changes billing, and others may not even read it", async () => {
  const draft = {
    engagementId,
    dueOn: today,
    taxMode: "added",
    lines: [line(100)],
  };
  const preparer = setup("tax_preparer");
  await preparer.invoices.get({ id: PARTIAL });
  await assert.rejects(preparer.invoices.create(draft), failsWith("forbidden"));
  for (const role of ["reception", "document_reviewer"]) {
    const { provider, invoices, payments, activity } = setup();
    await invoices.recordPayment(pay(await invoices.get({ id: PARTIAL })));
    provider.previewRole(role);
    for (const read of [
      () => invoices.list({}),
      () => invoices.getSummary(),
      () => invoices.get({ id: PARTIAL }),
      () => payments.list({}),
    ])
      await assert.rejects(read(), failsWith("forbidden"));
    const { items } = await activity.list({
      customerId: "cus_1042",
      limit: 100,
    });
    assert.ok(!items.some(({ kind }) => kind === "payment_recorded"));
  }
  const { provider, invoices } = setup();
  provider.openSession({ engagementId, scope: "intake" });
  await assert.rejects(invoices.list({}), failsWith("forbidden"));
});

test("one customer's billing never holds another's", async () => {
  const { invoices, payments } = setup();
  const customerId = "cus_1042";
  for (const { items } of [
    await invoices.list({ customerId, limit: 100 }),
    await payments.list({ customerId, limit: 100 }),
  ]) {
    assert.ok(items.length);
    assert.ok(items.every(({ customer }) => customer.id === customerId));
  }
});
