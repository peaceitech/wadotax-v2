import { ServiceError } from "./errors.js";

/*
 * Which provider answers, for staff and for customers.
 *
 * To connect the real API: write a provider with the operations listed in
 * create-services.js, add it here, and change `source`. Screens do not change.
 * An unknown source fails. It never falls back to fictional data.
 */
const source = "mock";

const providers = {
  mock: () => import("../mocks/provider.js").then((mocks) => mocks.provider),
};

export function loadProvider() {
  if (!providers[source])
    throw new ServiceError("not_configured", {
      message: `There is no "${source}" data provider.`,
    });
  return providers[source]();
}

// While true, screens must show a "Fictional data" notice.
export const isFictional = source === "mock";
