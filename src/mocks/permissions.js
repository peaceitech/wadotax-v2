import { permissions } from "../lib/constants.js";

/*
 * What each role may do in the mock server. A proposal: the owner and
 * Developer 1 have not confirmed it. Screens never read this file. They ask
 * the current user's `permissions`, and the server checks every request.
 */
const roles = {
  business_admin: permissions,
  tax_preparer: permissions.filter(
    (item) =>
      ![
        "engagements.reassign",
        "engagements.set_priority",
        "billing.manage",
        "memberships.manage",
        "reports.view",
        "practice.manage",
      ].includes(item),
  ),
  // Reviewing files is not reviewing a case, so the document reviewer sees
  // preparation work and cannot decide on it.
  // Reception may not record paper yet. That waits for the owner.
  reception: [
    "customers.manage",
    "customers.contact",
    "engagements.create",
    "intake.manage",
    "documents.request",
    "follow_ups.manage",
    "appointments.manage",
    "guest_links.manage",
    "tickets.manage",
    "notes.create",
  ],
  document_reviewer: [
    "documents.receive",
    "documents.review",
    "documents.request",
    "follow_ups.manage",
    "notes.create",
  ],
};

export const permissionsOf = (role) => roles[role] ?? [];
