import { addDays, getToday } from "../../lib/dates.js";

/*
 * Invoices that were issued for open cases. Days are relative to today.
 * Completed work is always issued and paid in full, and every other case has
 * a draft. Whether an invoice is paid says nothing about the case: the work
 * on 3216 is approved while its invoice is overdue.
 */
const day = (days) => addDays(getToday(), days);

export const issuedInvoices = {
  eng_3225: {
    issuedOn: day(-16),
    dueOn: day(5),
    payments: [[4000, "e_transfer", "DEMO-310", day(-3)]],
  },
  eng_3227: { issuedOn: day(-35), dueOn: day(-5) },
  eng_3216: {
    issuedOn: day(-20),
    dueOn: day(-6),
    extraLines: [
      { description: "Dividend slips", quantity: 2, unitCents: 2500 },
    ],
    payments: [
      [20000, "cheque", "DEMO-118", day(-12)],
      [5000, "card", "DEMO-204", day(-2)],
    ],
  },
  eng_3213: { issuedOn: day(-2), dueOn: day(12), taxMode: "included" },
};
