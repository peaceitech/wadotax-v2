// Sample fees before tax. The owner has not approved them for customers.
// null means that no sample fee has been proposed.
const fee = (service, amountCents) => ({
  service,
  fee: amountCents && { amountCents, currency: "CAD" },
});

export const serviceOfferings = [
  fee("personal_t1", 5000),
  fee("corporate_t2", 50000),
  fee("gst_hst", 8000),
  fee("bookkeeping", 15000),
  fee("cra_letter", 7500),
  fee("form", null),
];
