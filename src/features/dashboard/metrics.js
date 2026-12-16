import {
  AlarmClock,
  BriefcaseBusiness,
  Files,
  MessagesSquare,
} from "lucide-react";
import { workViewLabels } from "@/lib/labels";

// How each summary card looks, and the detail under its number.
const details = {
  active: {
    icon: BriefcaseBusiness,
    note: ({ assignedToMe }) => `${assignedToMe} assigned to me`,
  },
  inquiries: {
    icon: MessagesSquare,
    note: ({ dueToday }) => `${dueToday} due today`,
  },
  review: {
    icon: Files,
    note: ({ staffAssisted }) => `${staffAssisted} staff-assisted`,
  },
  urgent: {
    icon: AlarmClock,
    note: ({ overdue }) => `${overdue} overdue`,
  },
};

export const getMetric = (view) => ({
  label: workViewLabels[view],
  color: `var(--metric-${view})`,
  ...details[view],
});

// A smooth line through [x, y] points.
export const curve = (points) =>
  points.reduce((path, [x, y], index) => {
    if (!index) return `M${x},${y}`;
    const [previousX, previousY] = points[index - 1];
    const middle = (x + previousX) / 2;
    return `${path} C${middle},${previousY} ${middle},${y} ${x},${y}`;
  }, "");
