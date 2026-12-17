import { tables } from "./data/index.js";
import { createMockProvider } from "./provider.js";
import { createEngagement, createSubmission } from "./records.js";

/*
 * What a customer sees, for the development page at /dev/intake. It has its
 * own copy of the records, so nothing here appears in the staff workspace.
 * Delete it when guest links and portal sessions are real.
 */
const portalCase = createEngagement(3301, "cus_1023", "personal_t1", {
  taxYear: 2026,
  intakeChannel: "website",
});

export const provider = createMockProvider(
  (globalThis.__WADOTAX_MOCK__ ??= {}),
  {
    ...tables,
    engagements: [portalCase, ...tables.engagements],
    intakeSubmissions: [
      createSubmission(portalCase),
      ...tables.intakeSubmissions,
    ],
  },
);

// What each link or session permits: one engagement and one scope.
export const grants = {
  guest: { engagementId: "eng_3211", scope: "intake" },
  portal: { engagementId: portalCase.id, scope: "intake" },
  upload: { engagementId: "eng_3203", scope: "upload", source: "guest" },
  "portal-upload": {
    engagementId: "eng_3204",
    scope: "upload",
    source: "portal",
  },
};
