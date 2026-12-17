import { createServices } from "./create-services.js";

/*
 * Demonstrates the limited sessions of customers, for /dev/intake only. The
 * provider refuses everything that the open session does not permit.
 * Delete this file when guest links and portal sessions are real.
 */
const load = () => import("../mocks/customer-preview-provider.js");

export const { intake, documentRequirements } = createServices(
  async () => (await load()).provider,
);

// Opens a "guest", "portal" or "upload" session and returns its engagement.
export async function openPreview(view) {
  const { provider, grants } = await load();
  provider.openSession(grants[view]);
  return grants[view];
}
