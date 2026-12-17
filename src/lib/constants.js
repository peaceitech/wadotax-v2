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

export const intakeStates = ["draft", "submitted"];
// Every service has these five steps. Their labels depend on the service.
export const intakeSteps = [
  "details",
  "situation",
  "activity",
  "documents",
  "review",
];
export const invoiceStatuses = ["draft", "open", "paid"];
export const followUpStatuses = ["open", "done"];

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
  "preferences_updated",
  "access_changed",
  "follow_up_scheduled",
  "follow_up_completed",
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
  "follow_ups.manage",
  "notes.create",
  "billing.view",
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
