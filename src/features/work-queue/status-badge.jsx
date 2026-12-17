import { Badge } from "@/components/ui/badge";
import { priorityLabels, workStatusLabels } from "@/lib/labels";

const variants = {
  inquiry: "success",
  intake: "info",
  follow_up: "warning",
  missing_documents: "warning",
  review: "review",
  ready: "success",
  in_progress: "secondary",
  awaiting_reply: "warning",
};

// Urgent work shows its priority first and keeps its real status below.
export function StatusBadge({ status, priority }) {
  if (priority !== "urgent")
    return (
      <Badge dot variant={variants[status]}>
        {workStatusLabels[status]}
      </Badge>
    );
  return (
    <span className="inline-block">
      <Badge dot variant="destructive">
        {priorityLabels.urgent}
      </Badge>
      <span className="mt-0.5 block text-[11px] text-muted-foreground">
        {workStatusLabels[status]}
      </span>
    </span>
  );
}
