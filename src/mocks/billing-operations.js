import {
  createInvoiceSchema,
  issueInvoiceSchema,
  listInvoicesSchema,
  listPaymentsSchema,
  recordPaymentSchema,
  updateInvoiceSchema,
} from "../lib/schemas.js";
import { getToday } from "../lib/dates.js";
import { serviceLabels } from "../lib/labels.js";
import {
  getInvoiceStatus,
  getInvoiceTotals,
  getLineAmount,
  isInInvoiceFilter,
  SAMPLE_TAX_RATE,
  sortInvoices,
  summarizeInvoices,
} from "../lib/workflow/billing.js";
import { ServiceError } from "../services/errors.js";

/*
 * The billing part of the mock server. No money moves: a payment is a record
 * of what staff say they received. Nothing here reads or changes the stage,
 * the review or the filing of a case.
 */
export function createBillingOperations({
  store,
  parse,
  paginate,
  includes,
  allow,
  log,
  getUserId,
  getCase,
  nextNumber,
  staffName,
}) {
  const refuse = (field, message) => {
    throw new ServiceError("validation_failed", {
      fields: { [field]: message },
    });
  };
  const paymentsOf = (invoiceId) =>
    store
      .all("payments")
      .filter(({ allocations }) =>
        allocations.some((item) => item.invoiceId === invoiceId),
      );
  // What was received is always added up from the payments, never stored.
  const paidFor = (invoiceId) =>
    store
      .all("payments")
      .flatMap(({ allocations }) => allocations)
      .filter((item) => item.invoiceId === invoiceId)
      .reduce((sum, { amountCents }) => sum + amountCents, 0);

  const describePayment = ({ allocations, recordedBy, ...payment }) => ({
    ...payment,
    recordedByName: staffName(recordedBy),
  });

  function present(invoice) {
    const { issuedBy, history, ...record } = invoice;
    const summary = getCase(invoice.engagementId);
    const totals = getInvoiceTotals(invoice);
    const paidCents = paidFor(invoice.id);
    return {
      ...record,
      ...totals,
      lines: invoice.lines.map((line) => ({
        ...line,
        amountCents: getLineAmount(line),
      })),
      paidCents,
      // Nobody owes a draft.
      balanceCents:
        invoice.state === "draft" ? 0 : totals.totalCents - paidCents,
      currency: "CAD",
      status: getInvoiceStatus(
        { ...invoice, ...totals, paidCents },
        getToday(),
      ),
      issuedByName: staffName(issuedBy),
      engagement: summary,
      customer: summary.customer,
      // An issued invoice keeps the names it was issued to.
      billTo: invoice.billTo ?? getBillTo(summary),
    };
  }
  const getBillTo = ({ customer, organization }) => ({
    name: customer.displayName,
    reference: customer.reference,
    organization:
      organization && !organization.customerId
        ? organization.displayName
        : null,
  });

  const presentDetails = (invoice) => ({
    ...present(invoice),
    payments: paymentsOf(invoice.id).map(describePayment),
    history: invoice.history
      .map(({ actorId, ...entry }) => ({
        ...entry,
        actorName: staffName(actorId),
      }))
      .toReversed(),
  });

  const withEvent = (invoice, event) => [
    ...invoice.history,
    { event, at: new Date().toISOString(), actorId: getUserId() },
  ];

  const findInvoices = ({ customerId, engagementId }) =>
    store
      .all("invoices")
      .filter(
        (item) =>
          (!customerId || item.customerId === customerId) &&
          (!engagementId || item.engagementId === engagementId),
      );

  // A draft that is still the version on screen.
  function openDraft({ id, version }) {
    const invoice = store.find("invoices", id);
    if (invoice.state !== "draft") throw new ServiceError("conflict");
    if (invoice.version !== version) throw new ServiceError("stale_record");
    return invoice;
  }

  const invoices = {
    list(input) {
      allow("billing.view");
      const {
        search,
        status,
        sort,
        direction,
        customerId,
        engagementId,
        ...page
      } = parse(listInvoicesSchema, input);
      const items = findInvoices({ customerId, engagementId })
        .map(present)
        .filter(
          (item) =>
            isInInvoiceFilter(status, item) &&
            includes(
              [
                item.reference,
                item.customer.displayName,
                item.customer.reference,
                item.engagement.reference,
                serviceLabels[item.engagement.service],
              ],
              search,
            ),
        );
      return paginate(sortInvoices(items, { sort, direction }), page);
    },
    // For the whole practice, or for one customer.
    getSummary({ customerId } = {}) {
      allow("billing.view");
      return summarizeInvoices(findInvoices({ customerId }).map(present));
    },
    get({ id }) {
      allow("billing.view");
      return presentDetails(store.find("invoices", id));
    },

    create(input) {
      allow("billing.manage");
      const { engagementId, ...values } = parse(createInvoiceSchema, input);
      const { customerId } = store.find("engagements", engagementId);
      const number = nextNumber("invoices");
      const invoice = store.insert("invoices", {
        id: `inv_${number}`,
        reference: `INV-${number}`,
        engagementId,
        customerId,
        state: "draft",
        issuedOn: null,
        issuedBy: null,
        billTo: null,
        // The server sets the rate. The screen only chooses how it applies.
        taxRate: SAMPLE_TAX_RATE,
        ...values,
        history: [],
        version: 1,
      });
      invoice.history = withEvent(invoice, "created");
      return presentDetails(invoice);
    },
    update(input) {
      allow("billing.manage");
      const { id, version, ...values } = parse(updateInvoiceSchema, input);
      const invoice = openDraft({ id, version });
      return presentDetails(
        store.update("invoices", {
          id,
          version,
          ...values,
          history: withEvent(invoice, "updated"),
        }),
      );
    },
    // From here on, the invoice is what the customer received. It never
    // changes again: only payments are added to it.
    issue(input) {
      allow("billing.manage");
      const { id, version } = parse(issueInvoiceSchema, input);
      const invoice = openDraft({ id, version });
      if (!getInvoiceTotals(invoice).totalCents)
        refuse("lines", "Add at least one item with a price.");
      if (!invoice.dueOn) refuse("dueOn", "Choose a due date.");
      if (invoice.dueOn < getToday())
        refuse("dueOn", "Choose today or a later date.");
      const issued = store.update("invoices", {
        id,
        version,
        state: "issued",
        issuedOn: getToday(),
        issuedBy: getUserId(),
        billTo: getBillTo(getCase(invoice.engagementId)),
        history: withEvent(invoice, "issued"),
      });
      log("invoice_issued", issued.customerId, issued.engagementId, {
        subject: issued.reference,
      });
      return presentDetails(issued);
    },

    /*
     * Part of the balance or all of it. The version stops two people from
     * recording the same money at once, and the reference stops one payment
     * from being recorded twice.
     */
    recordPayment(input) {
      allow("billing.manage");
      const { id, version, ...values } = parse(recordPaymentSchema, input);
      const invoice = store.find("invoices", id);
      if (invoice.state !== "issued") throw new ServiceError("conflict");
      if (invoice.version !== version) throw new ServiceError("stale_record");
      const { balanceCents } = present(invoice);
      if (values.amountCents > balanceCents)
        refuse("amountCents", "This is more than the balance due.");
      if (values.receivedOn > getToday())
        refuse("receivedOn", "Choose today or an earlier date.");
      const same = (text) => text.replace(/\s+/g, "").toLowerCase();
      if (
        values.reference &&
        store
          .all("payments")
          .some(
            (item) =>
              item.method === values.method &&
              same(item.reference ?? "") === same(values.reference),
          )
      )
        refuse(
          "reference",
          "A payment with this reference is already recorded.",
        );
      store.insert("payments", {
        id: `pay_${store.all("payments").length + 1}`,
        customerId: invoice.customerId,
        ...values,
        reference: values.reference || null,
        allocations: [{ invoiceId: id, amountCents: values.amountCents }],
        recordedBy: getUserId(),
        recordedAt: new Date().toISOString(),
      });
      const updated = store.update("invoices", { id, version });
      log("payment_recorded", invoice.customerId, invoice.engagementId, {
        subject: invoice.reference,
      });
      return presentDetails(updated);
    },
  };

  const payments = {
    list(input) {
      allow("billing.view");
      const { search, customerId, ...page } = parse(listPaymentsSchema, input);
      const items = store
        .all("payments")
        .filter((item) => !customerId || item.customerId === customerId)
        .map((item) => {
          const invoice = store.find("invoices", item.allocations[0].invoiceId);
          const summary = getCase(invoice.engagementId);
          return {
            ...describePayment(item),
            currency: "CAD",
            invoice: { id: invoice.id, reference: invoice.reference },
            engagement: summary,
            customer: summary.customer,
          };
        })
        .filter((item) =>
          includes(
            [
              item.invoice.reference,
              item.reference ?? "",
              item.customer.displayName,
              item.customer.reference,
            ],
            search,
          ),
        )
        .toSorted((a, b) => b.receivedOn.localeCompare(a.receivedOn));
      return paginate(items, page);
    },
  };

  // What customers may see of their own invoices. Never a draft.
  const listIssued = (engagementIds) =>
    store
      .all("invoices")
      .filter(
        (item) =>
          item.state !== "draft" && engagementIds.includes(item.engagementId),
      )
      .map(present)
      .toSorted((a, b) => b.issuedOn.localeCompare(a.issuedOn))
      .map(
        ({
          id,
          reference,
          status,
          issuedOn,
          dueOn,
          totalCents,
          balanceCents,
          currency,
        }) => ({
          id,
          reference,
          status,
          issuedOn,
          dueOn,
          totalCents,
          balanceCents,
          currency,
        }),
      );

  // Reporting uses the same allocated cents as each invoice's balance.
  function collectedFor(engagementId) {
    return findInvoices({ engagementId })
      .filter((item) => item.state === "issued")
      .reduce((sum, item) => sum + paidFor(item.id), 0);
  }
  return { invoices, payments, listIssued, collectedFor };
}
