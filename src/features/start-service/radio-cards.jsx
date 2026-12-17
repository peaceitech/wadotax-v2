import { useId } from "react";
import { cn } from "cn";
import styles from "./start.module.css";

/*
 * One choice out of a few, shown as cards. These are real radio buttons, so
 * arrow keys move between them. options: [{ value, label, hint, icon }].
 * `layout`: "list" or "tiles".
 */
export function RadioCards({
  label,
  hideLabel = false,
  layout = "list",
  value,
  onChange,
  options,
  error,
  children,
}) {
  const id = useId();
  return (
    <fieldset
      className="min-w-0"
      aria-describedby={error ? `${id}-error` : undefined}
    >
      <legend
        className={cn(
          hideLabel ? "sr-only" : "text-base font-semibold tracking-tight",
        )}
      >
        {label}
      </legend>
      {children}
      <div className={styles[layout]}>
        {options.map(({ icon: Icon, ...option }) => (
          <label key={option.value} className={styles.option}>
            <input
              type="radio"
              name={id}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <Icon aria-hidden="true" />
            <span>
              {option.label}
              {option.hint && <small>{option.hint}</small>}
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-2 text-xs font-medium text-destructive"
        >
          {error}
        </p>
      )}
    </fieldset>
  );
}
