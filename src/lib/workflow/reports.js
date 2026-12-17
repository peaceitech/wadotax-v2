import {
  accessModeLabels,
  workStatusLabels,
  serviceLabels,
} from "../labels.js";
import { toAmountText } from "../money.js";

export const reportFilters = {
  all: () => true,
  open: (row) => row.status !== "completed",
  waiting: (row) =>
    ["missing_documents", "awaiting_reply"].includes(row.status),
  collected: (row) => row.collectedCents > 0,
  intake: (row) => row.status === "intake",
  restricted: (row) => row.restricted,
};

// Quoting alone cannot stop a spreadsheet from treating a cell as a formula.
function field(value) {
  const text = String(value).replace(/[\r\n\t]/g, " ");
  const safe = /^\s*[=+@-]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function reportCsv(rows) {
  return (
    [
      ["Case", "Opened", "Service", "Access", "Status", "Collected (CAD)"],
      ...rows.map((row) => [
        row.reference,
        row.openedOn,
        serviceLabels[row.service],
        accessModeLabels[row.accessMode],
        row.status === "completed" ? "Completed" : workStatusLabels[row.status],
        toAmountText(row.collectedCents),
      ]),
    ]
      .map((line) => line.map(field).join(","))
      .join("\r\n") + "\r\n"
  );
}
