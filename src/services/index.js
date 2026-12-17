import { createServices } from "./create-services.js";
import { ServiceError } from "./errors.js";
import { loadProvider } from "./source.js";

/*
 * The only way for staff screens to read or write data. Customer pages use
 * customer.js. source.js chooses the provider for both.
 */
export const {
  customers,
  engagements,
  intake,
  documentRequirements,
  documents,
  preparations,
  invoices,
  payments,
  activity,
  notes,
  communications,
  conversations,
  followUps,
  appointments,
  guestLinks,
  relationships,
  reports,
  practice,
  signatures,
  releases,
  tickets,
  serviceOfferings,
  staffUsers,
  currentUser,
  dashboard,
} = createServices(loadProvider);

// For demonstrations only. Fails when a real provider is in use.
export async function resetFictionalData() {
  const provider = await loadProvider();
  if (!provider.reset) throw new ServiceError("not_configured");
  provider.reset();
}

// For demonstrations only. Shows the workspace as another staff role sees it.
export async function previewRole(role) {
  const provider = await loadProvider();
  if (!provider.previewRole) throw new ServiceError("not_configured");
  provider.previewRole(role);
}

// For demonstrations only. Continues as a colleague, or as the first person
// again without an ID, so that a review can be shown by someone else.
export async function previewPerson(id = null) {
  const provider = await loadProvider();
  if (!provider.previewPerson) throw new ServiceError("not_configured");
  provider.previewPerson(id);
}

export { ServiceError } from "./errors.js";
export { isFictional } from "./source.js";
