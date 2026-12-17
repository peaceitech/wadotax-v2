import { createServices } from "./create-services.js";
import { ServiceError } from "./errors.js";

/*
 * The only way for screens to read or write data.
 *
 * To connect the real API: write a provider with the operations listed in
 * create-services.js, add it here, and change `source`. Screens do not change.
 * An unknown source fails. It never falls back to fictional data.
 */
const source = "mock";

const providers = {
  mock: () => import("../mocks/provider.js").then((mocks) => mocks.provider),
};

function loadProvider() {
  if (!providers[source])
    throw new ServiceError("not_configured", {
      message: `There is no "${source}" data provider.`,
    });
  return providers[source]();
}

// While true, screens must show a "Fictional data" notice.
export const isFictional = source === "mock";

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
  followUps,
  relationships,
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
