import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { describeAnswer, requirementStatusLabels } from "@/lib/labels";
import styles from "./intake.module.css";

/*
 * Every answer and document, by step. With `onEdit` each part can be changed.
 * `questions` holds only those that apply to the answers.
 */
export function Answers({ steps, questions, answers, checklist, onEdit }) {
  return (
    <div className={styles.answers}>
      {steps.slice(0, 4).map(({ key, label }) => {
        const lines =
          key === "documents"
            ? checklist.map((item) => [
                item.key,
                item.label,
                requirementStatusLabels[item.status],
              ])
            : questions
                .filter(({ step }) => step === key)
                .map((question) => [
                  question.key,
                  question.label,
                  describeAnswer(question, answers[question.key]),
                ]);
        return (
          <section key={key} aria-label={label}>
            <div>
              <h3>{label}</h3>
              {onEdit && (
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Edit ${label.toLowerCase()}`}
                  className="-mr-2 text-info"
                  onClick={() => onEdit(key)}
                >
                  <Pencil data-icon="inline-start" />
                  Edit
                </Button>
              )}
            </div>
            {lines.length ? (
              <dl>
                {lines.map(([id, name, text]) => (
                  <div key={id}>
                    <dt>{name}</dt>
                    <dd>{text}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className={styles.quiet}>
                {key === "documents"
                  ? "No documents suggested."
                  : "Nothing to answer here."}
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
