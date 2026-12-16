// Sample fees before tax. The owner has not approved them for customers.
const fee = (service, amountCents) => ({
  service,
  fee: { amountCents, currency: "CAD" },
});

export const serviceOfferings = [
  fee("personal_t1", 5000),
  fee("corporate_t2", 50000),
  fee("gst_hst", 8000),
  fee("bookkeeping", 15000),
  fee("cra_letter", 7500),
];
