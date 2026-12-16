// Stable codes from docs/API-CONTRACT.md. Store and send these, never labels.
// Display text is in labels.js. The order here is the order shown in lists.

export const customerTypes = ["individual", "corporation"];
export const accessModes = ["staff_assisted", "guest", "registered"];
export const languages = ["en", "fr", "om", "am", "ti"];
export const channels = ["whatsapp", "phone", "email", "website", "walk_in"];

export const serviceTypes = [
  "personal_t1",
  "corporate_t2",
  "gst_hst",
  "bookkeeping",
  "cra_letter",
];

export const engagementStatuses = [
  "intake",
  "follow_up",
  "missing_documents",
  "review",
  "ready",
];

export const craAuthorizations = [
  "unchecked",
  "verified",
  "pending",
  "not_needed",
];

export const requirementStatuses = [
  "missing",
  "received",
  "accepted",
  "not_needed",
];

export const intakeStates = ["draft", "submitted"];
export const invoiceStatuses = ["draft"];

export const staffRoles = [
  "business_admin",
  "reception",
  "tax_preparer",
  "document_reviewer",
];

export const provinces = [
  "AB",
  "BC",
  "MB",
  "NB",
  "NL",
  "NS",
  "NT",
  "NU",
  "ON",
  "PE",
  "QC",
  "SK",
  "YT",
];
