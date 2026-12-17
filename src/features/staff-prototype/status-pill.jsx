import { engagementStatusLabels } from "@/lib/labels";

// The first word of the label is the colour class in workspace.css.
export function StatusPill({ status }) {
  const label = engagementStatusLabels[status];
  return <span className={`pill ${label.split(" ")[0]}`}>{label}</span>;
}
