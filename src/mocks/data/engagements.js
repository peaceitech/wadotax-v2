/*
 * One record per service, customer and year. Status is not stored here: the
 * mock server calculates it. Closed engagements show earlier years and other
 * services for the same customer, and are left out of the work queue.
 */
const engagement = (number, customerId, service, intakeChannel, values) => ({
  id: `eng_${number}`,
  reference: `WT-${number}`,
  customerId,
  service,
  taxYear: 2026,
  intakeChannel,
  assignedTo: null,
  onHold: false,
  craAuthorization: "unchecked",
  closedAt: null,
  version: 1,
  ...values,
});

export const engagements = [
  engagement(1042, "cus_selam", "personal_t1", "whatsapp"),
  engagement(1041, "cus_daniel", "personal_t1", "phone", {
    assignedTo: "usr_preparer",
  }),
  engagement(1040, "cus_liya", "gst_hst", "email"),
  engagement(1039, "cus_noah", "corporate_t2", "website", {
    assignedTo: "usr_preparer",
  }),
  engagement(1038, "cus_sara", "personal_t1", "walk_in"),
  engagement(1037, "cus_elias", "cra_letter", "email", { onHold: true }),
  engagement(1036, "cus_hana", "personal_t1", "phone"),
  engagement(1035, "cus_aman", "bookkeeping", "website"),
  engagement(1034, "cus_ruth", "personal_t1", "whatsapp"),
  engagement(912, "cus_selam", "personal_t1", "walk_in", {
    taxYear: 2025,
    closedAt: "2026-04-20T15:00:00Z",
  }),
  engagement(911, "cus_noah", "gst_hst", "website", {
    taxYear: 2025,
    closedAt: "2026-03-12T15:00:00Z",
  }),
  engagement(910, "cus_noah", "corporate_t2", "website", {
    taxYear: 2025,
    closedAt: "2026-02-27T15:00:00Z",
  }),
  engagement(909, "cus_example_co", "bookkeeping", "email", {
    taxYear: 2025,
    closedAt: "2026-01-30T15:00:00Z",
  }),
];
