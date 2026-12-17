// Stable codes from docs/API-CONTRACT.md. Store and send these, never labels.
// Display text is in labels.js. The order here is the order shown in lists.

export const customerTypes = ["individual", "corporation"];
export const accessModes = ["staff_assisted", "guest", "registered"];
export const languages = ["en", "fr", "om", "am", "ti"];
export const channels = ["whatsapp", "phone", "email", "website", "walk_in"];

// How staff reach a customer. `channels` above is how the customer first came.
export const contactChannels = ["phone", "email", "whatsapp", "sms"];
export const messageChannels = ["whatsapp", "sms"];
export const consentStates = [
  "unknown",
  "express",
  "implied_review",
  "unsubscribed",
  "not_eligible",
];

export const serviceTypes = [
  "personal_t1",
  "corporate_t2",
  "gst_hst",
  "bookkeeping",
  "cra_letter",
  "form",
];

// Work identified by a fiscal, reporting or service period instead of a year.
export const periodServices = ["corporate_t2", "gst_hst", "bookkeeping"];

// Where the engagement stands. "open" means the intake and documents decide
// the status; see lib/workflow/status.js.
export const engagementStages = [
  "inquiry",
  "open",
  "in_progress",
  "awaiting_reply",
];
export const priorities = ["normal", "urgent"];

export const engagementStatuses = [
  "inquiry",
  "intake",
  "follow_up",
  "missing_documents",
  "review",
  "ready",
  "in_progress",
  "awaiting_reply",
];

// Named lists of open work. The rules are in lib/workflow/work-queue.js.
export const workViews = [
  "all",
  "active",
  "inquiries",
  "review",
  "urgent",
  "my_tasks",
  "due_today",
  "follow_ups",
  "alerts",
];
// The views shown as summary cards and trends, in their standard order.
export const dashboardMetrics = ["active", "inquiries", "review", "urgent"];
export const workScopes = ["all", "my_tasks", "due_today"];
export const dueWindows = ["overdue", "today", "tomorrow", "later"];
export const workSorts = ["customer", "service", "status", "owner", "due"];
export const pageSizes = [7, 10, 15, 25];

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

// Every way a document reaches us ends in the same review.
export const documentSources = [
  "whatsapp",
  "email",
  "paper",
  "portal",
  "guest",
];
export const documentStatuses = [
  "to_review",
  "unmatched",
  "awaiting_scan",
  "on_hold",
  "verified",
  "rejected",
];
// Named lists of documents. The rules are in lib/workflow/document-files.js.
export const documentViews = [
  "all",
  "needs_review",
  "unmatched",
  "verified",
  "on_hold",
];
export const documentSorts = ["newest", "oldest", "name"];
export const rejectionReasons = [
  "unreadable",
  "wrong_period",
  "wrong_document",
  "duplicate",
  "unsupported",
];
export const paperLocations = ["Tray A", "Tray B", "Tray C"];
// What a demonstration can pretend to receive.
export const sampleFiles = ["pdf", "photo", "duplicate", "unsupported"];

// The preparation of a case. The rules are in lib/workflow/preparation.js.
export const preparationStates = [
  "not_started",
  "preparing",
  "in_review",
  "awaiting_authorization",
  "approved",
  "ready_to_file",
  "completed",
];
export const preparationViews = [
  "all",
  "preparing",
  "in_review",
  "authorization",
  "approved",
];
export const checkDecisions = ["correction", "follow_up", "confirmed"];
// Why a check was not confirmed, or why work was sent back.
export const correctionReasons = [
  "mismatch",
  "incorrect_period",
  "evidence_incorrect",
  "calculation",
];
export const followUpReasons = [
  "customer_confirmation",
  "missing_support",
  "ask_preparer",
];
// How the customer approved one revision of the return. "signed_form" is only in
// earlier records. It has no checked signature, so it authorizes nothing.
export const authorizationMethods = [
  "signed_in_person",
  "signed_form",
  "portal_approval",
  "e_signature",
];
export const filingStatuses = [
  "not_applicable",
  "not_tracked",
  "not_filed",
  "ready_to_file",
];

export const intakeStates = ["draft", "submitted"];
// Every service has these five steps. Their labels depend on the service.
export const intakeSteps = [
  "details",
  "situation",
  "activity",
  "documents",
  "review",
];
// What an invoice is worth now. Calculated from its payments and due date.
export const invoiceStatuses = [
  "draft",
  "unpaid",
  "partial",
  "overdue",
  "paid",
];
export const invoiceFilters = ["all", "outstanding", ...invoiceStatuses];
export const invoiceSorts = [
  "number",
  "customer",
  "status",
  "due",
  "total",
  "balance",
];
export const taxModes = ["added", "included", "none"];
export const paymentMethods = ["e_transfer", "card", "cash", "cheque"];

// A follow-up is a staff task. "cancelled" is for tasks whose reason is gone.
// The rules are in lib/workflow/tasks.js.
export const followUpStatuses = ["open", "done", "cancelled"];
export const taskViews = ["open", "today", "overdue", "done", "reminders"];

export const appointmentKinds = ["office", "phone"];
export const appointmentStatuses = ["booked", "completed", "cancelled"];

// What a guest link permits. See lib/workflow/customer-access.js.
export const guestScopes = ["upload", "status"];
export const guestLinkDays = [1, 3, 7, 14];

// What a customer can ask us to call them about.
export const callbackTopics = [
  "document",
  "questions",
  "appointment",
  "billing",
  "cra_letter",
];

// How a customer can sign, and what became of a request. The rules are in
// lib/workflow/signatures.js.
export const signatureMethods = ["portal", "email", "paper"];
export const signatureStates = [
  "pending",
  "signed",
  "verified",
  "expired",
  "declined",
  "void",
  "superseded",
];
export const signatureVoidReasons = [
  "wrong_details",
  "other_method",
  "evidence_mismatch",
];

// How a released copy reaches the customer. See lib/workflow/delivery.js.
export const deliveryMethods = ["portal", "protected_email", "pickup"];

// Questions and requests without a paid service. See lib/workflow/tickets.js.
export const ticketKinds = [
  "question",
  "billing",
  "correction",
  "complaint",
  "form",
  "cra_letter",
];
export const noticeKinds = ["review", "assessment", "balance", "other"];
export const ticketDispositions = [
  "answered",
  "service_started",
  "no_action",
  "duplicate",
];

// Entries of the history that need the right to see billing.
export const billingKinds = ["invoice_issued", "payment_recorded"];

// Entries of a customer's history.
export const activityKinds = [
  "note",
  ...contactChannels,
  "file_request",
  "document_received",
  "document_scanned",
  "document_matched",
  "document_unmatched",
  "document_reviewed",
  "document_rejected",
  "document_reopened",
  "engagement_opened",
  "engagement_assigned",
  "engagement_updated",
  "intake_started",
  "intake_submitted",
  "intake_reopened",
  "preparation_submitted",
  "preparation_returned",
  "preparation_approved",
  "authorization_requested",
  "authorization_recorded",
  "invoice_issued",
  "payment_recorded",
  "preferences_updated",
  "access_changed",
  "follow_up_scheduled",
  "follow_up_updated",
  "follow_up_completed",
  "follow_up_reopened",
  "appointment_booked",
  "appointment_moved",
  "appointment_completed",
  "appointment_cancelled",
  "appointment_confirmed",
  "callback_requested",
  "guest_link_created",
  "guest_link_revoked",
  "signature_requested",
  "signature_signed",
  "signature_declined",
  "signature_help",
  "signature_voided",
  "copy_released",
  "copy_delivered",
  "copy_opened",
  "copy_withdrawn",
  "ticket_opened",
  "ticket_replied",
  "ticket_closed",
];

// Proposed. The server decides and checks them; see docs/API-CONTRACT.md.
export const permissions = [
  "customers.manage",
  "customers.change_access",
  "customers.contact",
  "engagements.create",
  "engagements.update",
  "engagements.reassign",
  "engagements.set_priority",
  "intake.manage",
  "documents.request",
  "documents.receive",
  "documents.review",
  "documents.release",
  "cases.prepare",
  "cases.review",
  "follow_ups.manage",
  "appointments.manage",
  "guest_links.manage",
  "tickets.manage",
  "notes.create",
  "billing.view",
  "billing.manage",
  "relationships.manage",
  "memberships.manage",
  "reports.view",
  "practice.manage",
];

export const familyKinds = ["spouse", "parent", "child", "sibling"];
export const companyRoles = [
  "director",
  "shareholder",
  "bookkeeper",
  "contact",
];
export const companyScopes = ["status", "upload", "summaries"];
export const reportViews = [
  "all",
  "open",
  "waiting",
  "collected",
  "intake",
  "restricted",
];
export const officeZones = [
  "America/Toronto",
  "America/Edmonton",
  "America/Vancouver",
];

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
