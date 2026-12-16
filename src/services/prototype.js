import { createServices } from "./create-services.js";

/*
 * Data for the original staff prototype only. It has its own nine cases, so
 * changes here never appear in the new staff workspace.
 * Delete this file with the prototype.
 */
const loadProvider = () =>
  import("../mocks/prototype-provider.js").then((mocks) => mocks.provider);

export const {
  customers,
  engagements,
  intake,
  documentRequirements,
  invoices,
  serviceOfferings,
} = createServices(loadProvider);

export const resetFictionalData = async () => (await loadProvider()).reset();
