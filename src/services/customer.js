import { createServices, customerOperations } from "./create-services.js";
import { ServiceError } from "./errors.js";
import { loadProvider } from "./source.js";

/*
 * What the portal and guest pages may call. They never import the staff
 * services in index.js. The provider decides who is asking: no operation here
 * takes a customer ID.
 */
export const { access, intake, documentRequirements } = createServices(
  async () => (await loadProvider()).customer,
  customerOperations,
);

// For demonstrations only. Prepares a situation that takes many steps.
export async function previewScenario(name) {
  const provider = await loadProvider();
  if (!provider.runScenario) throw new ServiceError("not_configured");
  provider.runScenario(name);
}

// For demonstrations only. Stands in for the sign-in of a registered customer.
export async function previewPortal(customerId) {
  const provider = await loadProvider();
  if (!provider.openPortal) throw new ServiceError("not_configured");
  provider.openPortal(customerId);
}
