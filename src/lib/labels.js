import { formatDate } from "./dates.js";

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

// What a new customer shares with an existing one. See findSharedDetails().
export const matchLabels = {
  displayName: "Same name",
  phone: "Same phone",
  email: "Same email",
};

export const contactChannelLabels = {
  phone: "Call",
  email: "Email",
  whatsapp: "WhatsApp",
  sms: "SMS",
};

// Why a channel cannot be used. See getContactBlock().
export const contactBlockLabels = {
  restricted: "Contact restricted. Ask a supervisor to review.",
  no_address: "There is no phone or email on file for this channel.",
  unverified: "Verify this contact before using it.",
  no_consent: "Consent is missing for this channel.",
};

export const serviceLabels = {
  personal_t1: "Personal T1",
  corporate_t2: "Corporate T2",
  gst_hst: "GST/HST",
  bookkeeping: "Bookkeeping",
  cra_letter: "CRA letter",
  form: "Forms",
};

// The service in the title of its intake, and a short form code.
export const intakeTitles = {
  personal_t1: "Personal tax",
  corporate_t2: "Corporate tax",
  gst_hst: "GST/HST",
  bookkeeping: "Bookkeeping",
  cra_letter: "CRA letter",
  form: "Form preparation",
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
  my_tasks: "My cases",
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
  in_progress: "Continue preparation",
  awaiting_reply: "Check for a reply",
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

// Whether WadoTax may represent the customer at the CRA.
export const craAccessLabels = {
  unchecked: "Not confirmed",
  verified: "Authorized",
  pending: "Pending",
  not_needed: "Not needed",
};

export const invoiceStatusLabels = {
  draft: "Draft",
  unpaid: "Unpaid",
  partial: "Partial",
  overdue: "Overdue",
  paid: "Paid",
};
export const invoiceFilterLabels = {
  all: "All statuses",
  outstanding: "Outstanding",
  ...invoiceStatusLabels,
};
export const taxModeLabels = {
  added: "13% added",
  included: "13% included",
  none: "No tax",
};
export const paymentMethodLabels = {
  e_transfer: "Interac e-Transfer",
  card: "Card",
  cash: "Cash",
  cheque: "Cheque",
};
export const invoiceEventLabels = {
  created: "Draft created",
  updated: "Draft changed",
  issued: "Issued",
};

export const relationshipLabels = {
  spouse: "Spouse",
  parent: "Parent",
  child: "Child",
  sibling: "Sibling",
  director: "Director",
  shareholder: "Shareholder",
  bookkeeper: "Bookkeeper",
  contact: "Authorized contact",
};

export const scopeLabels = {
  status: "Status only",
  upload: "Upload only",
  summaries: "Released summaries",
  services: "Company services",
  none: "No access",
};
export const membershipLabels = {
  pending: "Pending",
  verified: "Verified",
  revoked: "Revoked",
};
export const reportLabels = {
  all: "All cases",
  open: "Open work",
  waiting: "Waiting on client",
  collected: "Collected",
  intake: "Intake",
  restricted: "Contact restricted",
};
export const officeLabels = {
  name: "Business name",
  phone: "Office phone",
  address: "Street address",
  suite: "Floor and suite",
  city: "City",
  province: "Province",
  zone: "Office time zone",
  language: "Default language",
};
export const auditLabels = {
  family_added: "Family link added",
  family_removed: "Family link removed",
  company_added: "Company membership requested",
  company_verified: "Company access verified",
  company_revoked: "Company access revoked",
  report_exported: "Practice report exported",
  staff_updated: "Staff permissions updated",
  office_updated: "Practice settings saved",
};

export const ticketKindLabels = {
  question: "Question",
  billing: "Billing",
  correction: "Correction",
  complaint: "Complaint",
  form: "Form",
  cra_letter: "CRA letter",
};
export const ticketStatusLabels = { open: "Open", closed: "Closed" };
export const ticketProgressLabels = {
  waiting: "With our team",
  answered: "Answered",
  closed: "Closed",
};
export const noticeKindLabels = {
  review: "Request for information",
  assessment: "Notice of assessment",
  balance: "Balance owing",
  other: "Other letter",
};
export const ticketDispositionLabels = {
  answered: "Answered",
  service_started: "Service started",
  no_action: "No action needed",
  duplicate: "Duplicate request",
};
export const ticketEventLabels = {
  opened: (detail) => `Request recorded · ${channelLabels[detail]}`,
  assigned: (detail) => `Assigned to ${detail}`,
  priority: (detail) =>
    detail === "urgent" ? "Marked urgent" : "No longer urgent",
  escalated: () => "Escalated to a manager",
  settled: () => "Escalation ended",
  linked: (detail) => `Linked to ${detail}`,
  unlinked: () => "No longer linked to a case",
  deadline: (detail) =>
    `Deadline checked: ${formatDate(detail, { dateStyle: "medium" })}`,
  closed: (detail) => `Closed · ${ticketDispositionLabels[detail]}`,
  reopened: () => "Reopened",
};

// How a reply reaches the customer. It is recorded, and never sent.
export const replyRouteLabels = {
  portal: "in the portal",
  phone: "by phone",
  email: "by email",
  whatsapp: "by WhatsApp",
};

export const signatureFormLabels = { t183: "T183", t183corp: "T183CORP" };
export const signatureMethodLabels = {
  portal: "Portal",
  email: "Email invitation",
  paper: "Paper at the office",
};
export const signatureStateLabels = {
  pending: "Awaiting signature",
  signed: "Signed, to check",
  verified: "Verified",
  expired: "Expired",
  declined: "Declined",
  void: "Void",
  superseded: "Superseded",
};
export const signatureVoidLabels = {
  wrong_details: "Wrong details",
  other_method: "They sign another way",
  evidence_mismatch: "Evidence does not match",
  replaced: "Replaced by a newer request",
};
export const signatureEventLabels = {
  requested: (detail) => `Requested · ${signatureMethodLabels[detail]}`,
  signed: (detail) => (detail === "paper" ? "Signed paper recorded" : "Signed"),
  verified: () => "Evidence verified",
  declined: () => "Declined",
  help: (detail) =>
    detail === "paper" ? "Asked to sign on paper" : "Asked for help",
  void: (detail) => `Voided · ${signatureVoidLabels[detail]}`,
};
// Why someone cannot sign or receive a copy now.
export const recipientBlockLabels = {
  restricted: "Contact with this person is restricted.",
  unverified: "Their phone and email are not verified.",
  authority: "Their authority for this company is not verified.",
  contact_changed: "Their contact details changed after this was approved.",
  file_changed: "The file is no longer the approved one.",
};
export const signatureGapLabels = {
  no_form:
    "This service has no approved signing form yet. The return stays on hold until its filing requirement is reviewed.",
  quebec:
    "Quebec needs its own form, which is not set up yet. The return stays on hold until its filing requirement is reviewed.",
};

export const deliveryMethodLabels = {
  portal: "Portal",
  protected_email: "Protected email",
  pickup: "Office pickup",
};
export const releaseStateLabels = {
  on_hold: "On hold",
  approved: "Approved, not delivered",
  released: "Released",
  opened: "Opened",
  delivered: "Delivered",
  withdrawn: "Withdrawn",
};

export const loyaltyLabels = { gold: "Gold", premium: "Premium" };

export const requirementStatusLabels = {
  missing: "Missing",
  received: "Received",
  accepted: "Accepted",
  not_needed: "Not needed",
};

export const documentSourceLabels = {
  whatsapp: "WhatsApp",
  email: "Email",
  paper: "Paper",
  portal: "Portal",
  guest: "Guest link",
};
export const documentStatusLabels = {
  to_review: "To review",
  unmatched: "Unmatched",
  awaiting_scan: "Awaiting scan",
  on_hold: "On hold",
  verified: "Verified",
  rejected: "Rejected",
};
export const documentSortLabels = {
  newest: "Newest",
  oldest: "Oldest",
  name: "A–Z",
};
export const rejectionLabels = {
  unreadable: "Unreadable",
  wrong_period: "Wrong year or period",
  wrong_document: "Wrong document",
  duplicate: "Duplicate copy",
  unsupported: "File type not supported",
};
export const sampleFileLabels = {
  pdf: "PDF document",
  photo: "Phone photo",
  duplicate: "Copy of a file we have",
  unsupported: "Unsupported ZIP file",
};
// The history of one document. `detail` depends on the event.
export const documentEventLabels = {
  received: (detail) => (detail ? `Received · ${detail}` : "Received"),
  held: () => "Put on hold · File type not supported",
  duplicate: (detail) => `Looks the same as ${detail}`,
  scanned: (detail) => `Scan attached · ${detail} pages`,
  matched: (detail) => `Linked to case ${detail}`,
  unmatched: (detail) => `Removed from case ${detail}`,
  verified: () => "Verified",
  rejected: (detail) => `Rejected · ${rejectionLabels[detail]}`,
  reopened: () => "Returned to review",
  requested: (detail) => `Requested by ${detail}`,
};

export const preparationStateLabels = {
  not_started: "Ready to start",
  preparing: "Preparing",
  in_review: "In review",
  awaiting_authorization: "Awaiting authorization",
  approved: "Approved",
  ready_to_file: "Ready to file",
  completed: "Completed",
};
export const preparationViewLabels = {
  all: "All cases",
  preparing: "Preparing",
  in_review: "In review",
  authorization: "Authorization",
  approved: "Approved",
};
export const checkDecisionLabels = {
  confirmed: "Confirmed",
  correction: "Needs correction",
  follow_up: "Follow up",
  changed: "Evidence changed",
};
export const checkReasonLabels = {
  mismatch: "Mismatch in the working file",
  incorrect_period: "Incorrect period",
  evidence_incorrect: "Evidence needs correction",
  calculation: "Calculation needs correction",
  customer_confirmation: "Awaiting customer confirmation",
  missing_support: "Missing supporting document",
  ask_preparer: "Question for the preparer",
};
export const authorizationMethodLabels = {
  signed_in_person: "Signed at the office",
  signed_form: "Signed form returned",
  portal_approval: "Signed in the portal",
  e_signature: "Signed by invitation",
};
export const filingStatusLabels = {
  not_applicable: "Not part of this service",
  not_tracked: "Not tracked for earlier work",
  not_filed: "Not filed",
  ready_to_file: "Ready to file",
};

export const taskViewLabels = {
  open: "Open",
  today: "Today",
  overdue: "Overdue",
  done: "Done",
  reminders: "Reminders",
};
// Where a task came from. See getTaskSource().
export const taskSourceLabels = {
  manual: "Staff",
  intake: "Intake",
  preparation: "Preparation",
  document: "Document",
  appointment: "Appointment",
  callback: "Customer request",
  signature: "Signature",
  ticket: "Question",
};
export const appointmentKindLabels = { office: "In office", phone: "Phone" };
export const appointmentStatusLabels = {
  booked: "Booked",
  completed: "Completed",
  cancelled: "Cancelled",
};
// Why a time cannot be chosen. See appointments.getDay.
export const slotLabels = {
  past: "Past",
  staff_busy: "Staff member booked",
  customer_busy: "Customer booked",
};
export const guestScopeLabels = {
  upload: "Upload one document",
  status: "Check status",
};
export const guestLinkStateLabels = {
  active: "Active",
  expired: "Expired",
  revoked: "Revoked",
  used: "Used",
};

/* Customer actions, in the customer's words */

// "Sales records" inside a sentence. "T4 employment slips" stays as it is.
const inSentence = (label) =>
  /^[A-Z][a-z]/.test(label) ? label[0].toLowerCase() + label.slice(1) : label;
const isReplacement = ({ document }) => Boolean(document.replacementReason);
// { title, button, done } for each kind. Every entry receives the action.
export const customerActionLabels = {
  intake: {
    title: ({ started }) =>
      started ? "Finish your questions" : "Answer a few questions",
    button: ({ started }) => (started ? "Continue intake" : "Start intake"),
    done: () => "Questions submitted",
  },
  upload: {
    title: (action) =>
      `${isReplacement(action) ? "Replace" : "Send"} ${inSentence(action.document.label)}`,
    button: (action) =>
      isReplacement(action) ? "Replace document" : "Send document",
    done: ({ document }) =>
      `${document.label} ${document.status === "verified" ? "verified" : "received"}`,
  },
  signature: {
    title: ({ signature }) =>
      signature.method === "paper"
        ? "Sign your authorization at the office"
        : "Review and sign your authorization",
    button: () => "Review document",
    done: ({ signature }) =>
      ({
        verified: "Authorization verified",
        declined: "Authorization declined",
      })[signature.state] ?? "Authorization signed",
  },
  approval: {
    title: () => "Sign for your finished return",
    button: () => "How to sign",
  },
  reply: {
    title: () => "Reply to our question",
    button: () => "How to reply",
  },
  appointment: {
    title: () => "Confirm your appointment",
    button: () => "Review appointment",
    done: () => "Appointment confirmed",
  },
};
// What is asked, without the customer's own words or the team's notes.
export const getActionHelp = ({ kind, document }) =>
  ({
    intake: "You can stop and continue later.",
    upload: document?.replacementReason
      ? `We need a new copy: ${rejectionLabels[document.replacementReason].toLowerCase()}.`
      : "Send a copy here, or bring it to our Toronto office.",
    signature: "Read the whole document first. Signing does not file it.",
    approval:
      "We need your signature before we can file. Call us or visit the office, and we will go through it with you.",
    reply: "Call us or visit the office. Our team has one question for you.",
    appointment: "Let us know that this time still works for you.",
  })[kind];
export const customerDocumentLabels = {
  missing: "Missing",
  paper: "Paper received",
  received: "Received",
  verified: "Verified",
  not_needed: "Not needed",
};
export const callbackTopicLabels = {
  document: "A document",
  questions: "My tax questions",
  appointment: "An appointment",
  billing: "Billing",
  cra_letter: "A CRA letter",
};

// Progress in the customer's words. It never describes work inside the team.
export const customerStepLabels = {
  intake: "Intake",
  documents: "Documents",
  preparation: "Preparation",
  review: "Review",
  completed: "Completed",
};
export const customerStatusLabels = {
  needs_information: "Waiting for your information",
  checking_information: "Checking your information",
  needs_documents: "Waiting for documents",
  checking_documents: "Checking your documents",
  preparing: "In preparation",
  needs_reply: "Waiting for your reply",
  reviewing: "In review",
  needs_approval: "Waiting for your signature",
  checking_approval: "Checking your signature",
  reviewed: "Reviewed",
  completed: "Completed",
};
// The history of a preparation. `detail` depends on the event.
export const preparationEventLabels = {
  started: () => "Preparation started",
  confirmed: () => "Confirmed",
  correction: (detail) => `Needs correction · ${checkReasonLabels[detail]}`,
  follow_up: (detail) => `Follow up · ${checkReasonLabels[detail]}`,
  evidence_changed: () => "Evidence changed. Check it again",
  working_file: (detail) => `Working file attached · ${detail}`,
  submitted: (detail) => `Sent to ${detail} for review`,
  returned: (detail) => `Returned · ${checkReasonLabels[detail]}`,
  approved: () => "Approved after independent review",
  authorization_requested: (detail) =>
    `Authorization requested · ${contactChannelLabels[detail]}`,
  authorization_recorded: (detail) =>
    `Customer authorization recorded · ${authorizationMethodLabels[detail]}`,
  reopened: (detail) => `Reopened · ${checkReasonLabels[detail]}`,
};

export const permissionLabels = {
  "customers.manage": "Manage customers",
  "customers.change_access": "Change customer access",
  "customers.contact": "Contact customers",
  "engagements.create": "Start services",
  "engagements.update": "Update cases",
  "engagements.reassign": "Reassign cases",
  "engagements.set_priority": "Set case priority",
  "intake.manage": "Manage intake",
  "documents.request": "Request documents",
  "documents.receive": "Record paper receipts and arrivals",
  "documents.review": "Review documents",
  "documents.release": "Release copies to customers",
  "cases.prepare": "Prepare cases",
  "cases.review": "Review cases",
  "follow_ups.manage": "Manage tasks",
  "appointments.manage": "Manage appointments",
  "guest_links.manage": "Manage guest links",
  "tickets.manage": "Answer questions and requests",
  "notes.create": "Add private notes",
  "billing.view": "View billing",
  "billing.manage": "Manage invoices and record payments",
  "relationships.manage": "Manage family links",
  "memberships.manage": "Manage company access",
  "reports.view": "View and export practice reports",
  "practice.manage": "Manage staff, settings and activity",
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
  no_change: "No change",
  ontario: "Ontario",
  quebec: "Quebec",
  other_province: "Another province or territory",
  in_canada: "In Canada",
  outside_canada: "Outside Canada",
  one: "One",
  two: "Two",
  three_or_more: "Three or more",
  employment: "Employment",
  self_employment: "Self-employment",
  rideshare: "Rideshare & delivery",
  investments: "Investments",
  rental: "Rental income",
  pension: "Pension & benefits",
  other_income: "Other income",
  no_income: "No income",
  sole_proprietor: "Sole proprietorship",
  corporation: "Corporation",
  regular_method: "Regular",
  quick_method: "Quick method",
  director: "Director",
  authorized_contact: "Authorized contact",
  bookkeeper: "Bookkeeper",
  contact: "Authorized contact",
  accounting_software: "Accounting software",
  spreadsheet: "Spreadsheet",
  paper_records: "Paper records",
  cra_review: "Review",
  assessment: "Assessment",
  balance_owing: "Balance owing",
  benefits_form: "Benefits",
  residency_form: "Residency",
  myself: "Myself",
  a_dependant: "A dependant",
  a_business: "A business",
};

// Examples under each income source.
export const answerHints = {
  employment: "Salary, wages or tips",
  self_employment: "Business or freelance",
  rideshare: "Uber, Lyft or delivery apps",
  investments: "Interest or dividends",
  rental: "Property or room rentals",
  pension: "Retirement, EI or benefits",
  other_income: "Other sources of income",
  no_income: "No income for this year",
};
export const unsureLabel = "I’m not sure";

// One saved answer as text: a code, several codes, a date or typed words.
export function describeAnswer({ type }, answer) {
  if ([answer ?? []].flat().length === 0) return "Unanswered";
  if (answer === "unsure") return unsureLabel;
  if (type === "date") return formatDate(answer, { dateStyle: "medium" });
  if (type === "text") return answer;
  return [answer]
    .flat()
    .map((code) => (code === "unsure" ? unsureLabel : answerLabels[code]))
    .join(", ");
}

// What to tell someone when a service call fails. See services/errors.js.
export const errorMessages = {
  validation_failed: "Some information needs attention.",
  unauthenticated: "Your session has ended. Sign in again.",
  forbidden: "You do not have permission to do this.",
  not_found: "This record was not found.",
  contact_blocked:
    "This customer cannot be contacted this way. Check the restriction, verification and consent.",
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

// "Personal T1 · 2025". Names one engagement beside its customer, and the
// company too when the customer acts for one.
export const getWorkLabel = ({ service, taxYear, organization }) =>
  [
    serviceLabels[service],
    taxYear,
    organization && !organization.customerId && organization.displayName,
  ]
    .filter(Boolean)
    .join(" · ");
