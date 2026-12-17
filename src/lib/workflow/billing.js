/*
 * Invoice arithmetic and status, shared by the live preview and the server.
 * The server's result is the one that counts.
 *
 * Amounts are whole cents. The tax rate is in parts per million, so that
 * 14.975% is exact too: 13% is 130000. Nothing here knows about the case: an
 * unpaid invoice never stops a filing, and a payment never advances one.
 */

// A sample. The owner confirms the rate, and where it applies.
export const SAMPLE_TAX_RATE = 130000;
export const MAX_LINES = 50;

const MILLION = 1000000n;

// Half a cent rounds up.
const divide = (value, by) => Number((2n * value + by) / (2n * by));

export const getLineAmount = ({ quantity, unitCents }) => quantity * unitCents;

/*
 * taxMode "added": the prices are before tax. "included": the tax is inside
 * them, so the total stays what was quoted. "none": no tax. The tax is
 * rounded once, on the whole invoice.
 */
export function getInvoiceTotals({ lines, taxMode, taxRate }) {
  const priced = lines.reduce((sum, line) => sum + getLineAmount(line), 0);
  const rate = BigInt(taxRate);
  const taxCents = {
    none: () => 0,
    added: () => divide(BigInt(priced) * rate, MILLION),
    included: () => divide(BigInt(priced) * rate, MILLION + rate),
  }[taxMode]();
  return taxMode === "included"
    ? { subtotalCents: priced - taxCents, taxCents, totalCents: priced }
    : { subtotalCents: priced, taxCents, totalCents: priced + taxCents };
}

// "overdue" wins over "partial": what is left is late.
export function getInvoiceStatus(
  { state, dueOn, totalCents, paidCents },
  today,
) {
  if (state === "draft") return "draft";
  if (paidCents >= totalCents) return "paid";
  if (dueOn < today) return "overdue";
  return paidCents > 0 ? "partial" : "unpaid";
}

export const isOutstanding = ({ status }) =>
  ["unpaid", "partial", "overdue"].includes(status);

export const isInInvoiceFilter = (filter, invoice) =>
  filter === "all" ||
  (filter === "outstanding"
    ? isOutstanding(invoice)
    : invoice.status === filter);

// Drafts are private work: they are neither revenue nor owed.
export function summarizeInvoices(invoices) {
  const issued = invoices.filter(({ status }) => status !== "draft");
  const sum = (items, key) =>
    items.reduce((total, item) => total + item[key], 0);
  return {
    invoicedCents: sum(issued, "totalCents"),
    receivedCents: sum(issued, "paidCents"),
    outstandingCents: sum(issued, "balanceCents"),
    overdueCents: sum(
      issued.filter(({ status }) => status === "overdue"),
      "balanceCents",
    ),
    issued: issued.length,
    drafts: invoices.length - issued.length,
  };
}

const NO_DATE = "9999-12-31";
const numberOf = ({ reference }) => Number(reference.split("-")[1]);
const statusOrder = ["overdue", "partial", "unpaid", "draft", "paid"];
const comparisons = {
  number: (a, b) => numberOf(a) - numberOf(b),
  customer: (a, b) =>
    a.customer.displayName.localeCompare(b.customer.displayName),
  status: (a, b) =>
    statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status),
  due: (a, b) => (a.dueOn ?? NO_DATE).localeCompare(b.dueOn ?? NO_DATE),
  total: (a, b) => a.totalCents - b.totalCents,
  balance: (a, b) => a.balanceCents - b.balanceCents,
};
export function sortInvoices(items, { sort, direction }) {
  const sign = direction === "desc" ? -1 : 1;
  return items.toSorted(
    (a, b) =>
      sign * comparisons[sort](a, b) ||
      // Equal rows: the newest invoice first.
      comparisons.number(b, a),
  );
}
