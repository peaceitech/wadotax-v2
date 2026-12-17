import {
  ArrowRight,
  CircleHelp,
  FileCheck2,
  FileText,
  FolderOpen,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { requirementStatusLabels } from "@/lib/labels";
import { getChecklist } from "@/lib/workflow/intake";
import styles from "./intake.module.css";

const variants = {
  missing: "warning",
  received: "review",
  accepted: "success",
  not_needed: "secondary",
};

/*
 * The documents for the answers on screen, with the status of what the server
 * already has. A file that arrived stays in the list when an answer changes,
 * because only staff decide what happens to it.
 */
export function buildChecklist(definition, answers, requirements) {
  const statusOf = (key) =>
    requirements.find((item) => item.key === key)?.status ?? "missing";
  const needed = getChecklist(definition, answers);
  const arrived = requirements.filter(
    ({ key, status }) =>
      ["received", "accepted"].includes(status) &&
      !needed.some((item) => item.key === key),
  );
  return [
    ...needed.map((item) => ({ ...item, status: statusOf(item.key) })),
    ...arrived.map(({ key, label, status }) => ({
      key,
      label,
      status,
      extra: true,
    })),
  ];
}

export const countMissing = (checklist) =>
  checklist.filter(({ status }) => status === "missing").length;

export function Checklist({ items, full = false }) {
  if (!items.length)
    return (
      <p className={styles.quiet}>
        No documents suggested yet. The list updates with the answers.
      </p>
    );
  return (
    <ul>
      {items.map(({ key, label, status, extra }) => (
        <li key={key} className={styles.document} data-status={status}>
          <span aria-hidden="true">
            {status === "missing" ? <FileText /> : <FileCheck2 />}
          </span>
          <div>
            {label}
            {(!full || extra) && (
              <small>
                {[
                  !full && requirementStatusLabels[status],
                  extra && "Not needed for these answers",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            )}
          </div>
          {full && (
            <Badge variant={variants[status]}>
              {requirementStatusLabels[status]}
            </Badge>
          )}
        </li>
      ))}
    </ul>
  );
}

export function ChecklistCard({ items, onOpen }) {
  return (
    <section className={styles.card} aria-labelledby="checklist-title">
      <div className={styles.cardTitle}>
        <FolderOpen aria-hidden="true" />
        <h3 id="checklist-title">Document checklist</h3>
        <span aria-live="polite">
          {items.length}
          <span className="sr-only"> documents</span>
        </span>
      </div>
      <p className={styles.quiet}>Updates as you answer.</p>
      <Checklist items={items} />
      <button type="button" className={styles.link} onClick={onOpen}>
        View documents
        <ArrowRight aria-hidden="true" />
      </button>
    </section>
  );
}

// Answers that staff will look at.
export function ReviewNote({ questions, title = "Staff follow-up" }) {
  if (!questions.length) return null;
  return (
    <section className={styles.note} aria-label={title}>
      <h3>
        <CircleHelp aria-hidden="true" />
        {title} · {questions.length}
      </h3>
      <ul>
        {questions.map(({ key, label }) => (
          <li key={key}>{label}</li>
        ))}
      </ul>
    </section>
  );
}
