import { Check } from "lucide-react";
import styles from "./start.module.css";

// For the `ref` of a step in the dialog: moves focus there and shows it from
// the top, whatever was scrolled before.
export function showStep(element) {
  element?.focus({ preventScroll: true });
  element?.closest("form").scrollIntoView({ block: "start" });
}

const steps = ["Customer", "Service", "Review"];

// `at`: the current step, from 0.
export function Steps({ at }) {
  return (
    <ol aria-label="Steps" className={styles.steps}>
      {steps.map((label, index) => (
        <li
          key={label}
          aria-current={index === at ? "step" : undefined}
          data-done={index < at || undefined}
        >
          <span aria-hidden="true">{index < at ? <Check /> : index + 1}</span>
          {label}
          {index < at && <span className="sr-only"> (done)</span>}
        </li>
      ))}
    </ol>
  );
}
