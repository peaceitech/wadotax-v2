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
  form: "Forms",
};

export const customerTypeLabels = {
  individual: "Individual",
  corporation: "Corporation",
};

export const priorityLabels = { normal: "Normal", urgent: "Urgent" };

export const engagementStatusLabels = {
  inquiry: "New inquiry",
  intake: "Intake",
  follow_up: "Follow-up",
  missing_documents: "Missing files",
  review: "Review",
  ready: "Ready",
  in_progress: "In progress",
  awaiting_reply: "Awaiting reply",
};

// In a list of work, "Review" alone does not say what to review.
export const workStatusLabels = {
  ...engagementStatusLabels,
  review: "File review",
};

export const workViewLabels = {
  all: "All work",
  active: "Active engagements",
  inquiries: "New inquiries",
  review: "Files to review",
  urgent: "Urgent cases",
  my_tasks: "My tasks",
  due_today: "Due today",
  follow_ups: "Follow-ups",
  alerts: "Priority alerts",
};

export const dueWindowLabels = {
  overdue: "Overdue",
  today: "Today",
  tomorrow: "Tomorrow",
  later: "Later",
};

// The next action, and what staff should check first. See getNextAction().
export const nextActionLabels = {
  review_notice: "Review notice",
  inquiry: "Review inquiry",
  intake: "Continue intake",
  follow_up: "Resolve answers",
  missing_documents: "Follow up",
  review: "Review files",
  ready: "Start preparation",
  in_progress: "Open case",
  awaiting_reply: "Check status",
};
export const nextActionHelp = {
  review_notice: "Confirm the notice deadline, then assign a preparer.",
  inquiry: "Confirm the requested service and arrange the next step.",
  intake: "Verify the customer’s identity before confirming intake details.",
  follow_up: "Resolve the open answers or the hold before continuing.",
  missing_documents: "Review the checklist and agree on a follow-up time.",
  review: "Check the source and confirm the document belongs to this case.",
  ready: "Confirm the preparer and the next review date.",
  in_progress: "Review the case with the assigned preparer.",
  awaiting_reply: "Review the last contact before following up.",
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
