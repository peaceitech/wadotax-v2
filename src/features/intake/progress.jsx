import { Check } from "lucide-react";
import styles from "./intake.module.css";

// The steps of an intake. items: [{ key, label, done }]. `variant`: "rail" in
// the navy sidebar, or "bar" above the questions on small screens.
export function Progress({ items, current, onSelect, variant, disabled }) {
  const done = items.filter((item) => item.done).length;
  return (
    <div className={styles[variant]}>
      {variant === "rail" && (
        <>
          <p>
            <strong>Intake progress</strong>
            <span>
              {done} / {items.length}
            </span>
          </p>
          <div aria-hidden="true" className={styles.meter}>
            <span style={{ width: `${(done * 100) / items.length}%` }} />
          </div>
        </>
      )}
      <nav aria-label="Intake steps">
        {items.map((item, index) => (
          <button
            key={item.key}
            type="button"
            title={item.label}
            disabled={disabled}
            aria-current={current === item.key ? "step" : undefined}
            data-done={item.done || undefined}
            onClick={() => onSelect?.(item.key)}
          >
            <span aria-hidden="true">{item.done ? <Check /> : index + 1}</span>
            <span>
              {item.label}
              {item.done && <span className="sr-only"> (done)</span>}
            </span>
          </button>
        ))}
      </nav>
    </div>
  );
}
