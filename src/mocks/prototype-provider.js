import { tables } from "./data/prototype.js";
import { createMockProvider } from "./provider.js";

// The prototype's own records, with the same rules and test settings.
export const provider = createMockProvider(
  (globalThis.__WADOTAX_MOCK__ ??= {}),
  tables,
);
