import { getRequiredDocuments } from "../../lib/workflow/documents.js";
import { engagements } from "./engagements.js";
import { intakeSubmissions } from "./intake-submissions.js";

// Progress by engagement: document key, then [status, received file IDs].
const progress = {
  eng_1042: { income_slips: ["received", ["doc_1"]] },
  eng_1041: { income_slips: ["received", ["doc_2"]] },
  eng_1039: { financial_statements: ["received", ["doc_3"]] },
  eng_1036: { income_slips: ["received", ["doc_4"]] },
  eng_1035: {
    bank_statements: ["accepted", ["doc_5"]],
    sales_expense_records: ["accepted", ["doc_6"]],
  },
};

export const newRequirement = (engagementId, key) => ({
  id: `${engagementId.replace("eng", "req")}_${key}`,
  engagementId,
  key,
  status: "missing",
  documentIds: [],
  version: 1,
});

export const documentRequirements = engagements.flatMap(
  ({ id, service, closedAt }) => {
    const { answers } = intakeSubmissions.find(
      ({ engagementId }) => engagementId === id,
    );
    return getRequiredDocuments({ service, answers }).map(({ key }) => {
      const [status, documentIds] = progress[id]?.[key] ?? [
        closedAt ? "accepted" : "missing",
        [],
      ];
      return { ...newRequirement(id, key), status, documentIds };
    });
  },
);
