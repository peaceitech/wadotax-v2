// English display text for the codes in constants.js.

export const accessModeLabels = {
  staff_assisted: "Staff-assisted",
  guest: "Guest link",
  registered: "Portal",
};

export const languageLabels = {
  en: "English",
  fr: "French",
  om: "Oromo",
  am: "Amharic",
  ti: "Tigrigna",
};

export const channelLabels = {
  whatsapp: "WhatsApp",
  phone: "Phone",
  email: "Email",
  website: "Website",
  walk_in: "Walk-in",
};

export const serviceLabels = {
  personal_t1: "Personal T1",
  corporate_t2: "Corporate T2",
  gst_hst: "GST/HST",
  bookkeeping: "Bookkeeping",
  cra_letter: "CRA letter",
};

export const engagementStatusLabels = {
  intake: "Intake",
  follow_up: "Follow-up",
  missing_documents: "Missing files",
  review: "Review",
  ready: "Ready",
};

export const craAuthorizationLabels = {
  unchecked: "Unchecked",
  verified: "Verified",
  pending: "Pending",
  not_needed: "Not needed",
};

export const requirementStatusLabels = {
  missing: "Missing",
  received: "Received",
  accepted: "Accepted",
  not_needed: "Not needed",
};

export const staffRoleLabels = {
  business_admin: "Business admin",
  reception: "Reception",
  tax_preparer: "Tax preparer",
  document_reviewer: "Document reviewer",
};

export const answerLabels = {
  yes: "Yes",
  no: "No",
  unsure: "Unsure",
  extended: "Same number extended",
  new_number: "New number",
  continuing_resident: "Continuing resident",
  newcomer: "Newcomer",
  emigrant: "Emigrant",
  non_resident: "Non-resident",
  other: "Other",
  single: "Single",
  married: "Married",
  common_law: "Common-law",
  separated: "Separated",
  divorced: "Divorced",
  widowed: "Widowed",
};

// What to tell someone when a service call fails. See services/errors.js.
export const errorMessages = {
  validation_failed: "Some information needs attention.",
  unauthenticated: "Your session has ended. Sign in again.",
  forbidden: "You do not have permission to do this.",
  not_found: "This record was not found.",
  conflict: "This change conflicts with another record.",
  guest_link_expired: "This link has expired. Ask WadoTax for a new one.",
  stale_record:
    "Someone else changed this record. Reopen it to see the latest version.",
  rate_limited: "Too many requests. Wait a moment and try again.",
  server_error: "Something went wrong. Try again.",
  network_error: "The connection failed. Check your internet and try again.",
  not_configured: "This service is not connected yet.",
};

// Select options for a list of codes.
export const toOptions = (codes, labels) =>
  codes.map((value) => ({ value, label: labels[value] }));
