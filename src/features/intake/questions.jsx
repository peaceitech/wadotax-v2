import { useId } from "react";
import {
  BriefcaseBusiness,
  CarFront,
  ChartNoAxesCombined,
  Check,
  CircleHelp,
  CircleMinus,
  House,
  Landmark,
  Store,
  Wallet,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { answerHints, answerLabels, unsureLabel } from "@/lib/labels";
import styles from "./intake.module.css";

const icons = {
  employment: BriefcaseBusiness,
  self_employment: Store,
  rideshare: CarFront,
  investments: ChartNoAxesCombined,
  rental: House,
  pension: Landmark,
  other_income: Wallet,
  no_income: CircleMinus,
};
const UNSURE = "unsure";

/*
 * One question of an intake definition. Choices are real radio buttons and
 * checkboxes, so they work with the keyboard. `suggestion` is an answer from
 * an earlier return: it is shown and never filled in. With `lead`, the page
 * already shows the question above.
 */
export function Question({
  question,
  value,
  onChange,
  error,
  suggestion,
  lead = false,
}) {
  const id = useId();
  const { key, label, type } = question;
  const hint = !lead && question.hint;
  const typed = type === "date" || type === "text";
  const describedBy =
    [(hint || suggestion) && `${id}-hint`, error && `${id}-error`]
      .filter(Boolean)
      .join(" ") || undefined;
  const Answers = { choice: Choice, multiple: Multiple }[type] ?? Typed;
  return (
    <fieldset
      id={`question-${key}`}
      className={styles.question}
      data-lead={lead || undefined}
      aria-describedby={describedBy}
    >
      <legend className={lead ? "sr-only" : undefined}>{label}</legend>
      {(hint || suggestion) && (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
          {suggestion && (
            <span className={styles.suggestion}>{suggestion}</span>
          )}
        </p>
      )}
      <Answers
        id={id}
        question={question}
        value={value}
        onChange={onChange}
        control={
          typed && {
            "aria-label": label,
            "aria-invalid": Boolean(error) || undefined,
            "aria-describedby": describedBy,
          }
        }
      />
      {error && (
        <p id={`${id}-error`} role="alert" className={styles.problem}>
          {error}
        </p>
      )}
    </fieldset>
  );
}

const textOf = (code) => (code === UNSURE ? unsureLabel : answerLabels[code]);

function Choice({ id, question, value, onChange }) {
  return (
    <div className={styles.pills}>
      {question.options.map((code) => (
        <label key={code}>
          <input
            type="radio"
            name={id}
            value={code}
            checked={value === code}
            onChange={() => onChange(code)}
          />
          {code === UNSURE && <CircleHelp aria-hidden="true" />}
          {textOf(code)}
          {value === code && <Check aria-hidden="true" />}
        </label>
      ))}
    </div>
  );
}

// "No income" and "I'm not sure" stand alone.
export function toggle(question, chosen, code) {
  const { options, exclusive = [] } = question;
  if (chosen.includes(code)) return chosen.filter((item) => item !== code);
  if (exclusive.includes(code)) return [code];
  return options.filter(
    (item) =>
      item === code || (chosen.includes(item) && !exclusive.includes(item)),
  );
}

function Multiple({ question, value = [], onChange }) {
  const box = (code) => (
    <input
      type="checkbox"
      value={code}
      checked={value.includes(code)}
      onChange={() => onChange(toggle(question, value, code))}
    />
  );
  return (
    <>
      <div className={styles.tiles}>
        {question.options
          .filter((code) => code !== UNSURE)
          .map((code) => {
            const Icon = icons[code] ?? Wallet;
            return (
              <label key={code}>
                {box(code)}
                <span aria-hidden="true" className={styles.stamp}>
                  <Icon />
                </span>
                <span>
                  {answerLabels[code]}
                  <small>{answerHints[code]}</small>
                </span>
                <span aria-hidden="true" className={styles.box}>
                  <Check />
                </span>
              </label>
            );
          })}
      </div>
      {question.options.includes(UNSURE) && (
        <label className={styles.unsure}>
          {box(UNSURE)}
          <CircleHelp aria-hidden="true" />
          {unsureLabel}
          {value.includes(UNSURE) && <Check aria-hidden="true" />}
        </label>
      )}
    </>
  );
}

function Typed({ question, value = "", onChange, control }) {
  const unsure = value === UNSURE;
  const { type, min, max, maxLength } = question;
  return (
    <div className={styles.typed}>
      <Input
        {...control}
        type={type}
        min={min}
        max={max}
        maxLength={maxLength}
        autoComplete="off"
        value={unsure ? "" : value}
        onChange={(event) => onChange(event.target.value)}
        className={type === "date" ? "max-w-48" : undefined}
      />
      <label className={styles.unsure}>
        <input
          type="checkbox"
          checked={unsure}
          onChange={() => onChange(unsure ? "" : UNSURE)}
        />
        <CircleHelp aria-hidden="true" />
        {unsureLabel}
        {unsure && <Check aria-hidden="true" />}
      </label>
    </div>
  );
}
