import { cn } from "cn";
import { formatDate, getDueWindow, getToday } from "@/lib/dates";
import { dueWindowLabels } from "@/lib/labels";

// "Overdue", "Today", "Tomorrow" or the date.
export function getDueText(dueOn) {
  const window = getDueWindow(dueOn, getToday());
  if (!window) return "No date";
  return window === "later" ? formatDate(dueOn) : dueWindowLabels[window];
}

export function DueDate({ dueOn, prefix }) {
  const overdue = getDueWindow(dueOn, getToday()) === "overdue";
  return (
    <span
      title={dueOn ? formatDate(dueOn, { dateStyle: "long" }) : undefined}
      className={cn(
        "text-xs text-muted-foreground",
        overdue && "font-medium text-destructive",
      )}
    >
      {prefix && dueOn && !overdue && `${prefix} `}
      {getDueText(dueOn)}
    </span>
  );
}

// The same as a phrase: "Due today", "Overdue since Dec 12".
export function getDuePhrase(dueOn) {
  const window = getDueWindow(dueOn, getToday());
  if (!window) return "No due date";
  if (window === "overdue") return `Overdue since ${formatDate(dueOn)}`;
  return `Due ${window === "later" ? formatDate(dueOn) : window}`;
}
