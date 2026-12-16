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
