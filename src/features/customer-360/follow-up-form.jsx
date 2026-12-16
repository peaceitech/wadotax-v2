"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field } from "@/components/shared/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useSave } from "@/hooks/use-save";
import { addDays, addMonths, formatDate, getToday } from "@/lib/dates";
import { followUps } from "@/services";
import { RelatedWork, useRelatedWork } from "./related-work";
import styles from "./customer.module.css";

export const focusSelectedDay = () =>
  document.querySelector(`.${styles.days} [aria-pressed="true"]`);

// A task for a day, linked to one of the customer's services.
export function FollowUpForm({ customer, openWork, initialTask = "", onDone }) {
  const { refresh, notify } = useStaff();
  const { saving, error, save } = useSave();
  const [dueOn, setDueOn] = useState(getToday);
  const [task, setTask] = useState(initialTask);
  const related = useRelatedWork(openWork);

  async function submit(event) {
    event.preventDefault();
    const saved = await save((options) =>
      followUps.create(
        {
          customerId: customer.id,
          engagementId: related.engagementId,
          task,
          dueOn,
        },
        options,
      ),
    );
    if (!saved) return;
    refresh();
    onDone();
    notify(`Follow-up scheduled for ${formatDate(dueOn)}`);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <p className="text-xs text-muted-foreground">
        {customer.displayName} · {customer.reference}
      </p>
      <Calendar value={dueOn} onChange={setDueOn} />
      <RelatedWork {...related} />
      <Field label="Task" error={error?.fields.task}>
        {(control) => (
          <Input
            {...control}
            maxLength={180}
            autoComplete="off"
            placeholder="What needs following up?"
            value={task}
            onChange={(event) => setTask(event.target.value)}
          />
        )}
      </Field>
      {error && <ErrorNotice error={error} />}
      <Button
        type="submit"
        className="w-full"
        loading={saving}
        disabled={!task.trim()}
      >
        Schedule · {formatDate(dueOn)}
      </Button>
    </form>
  );
}

const weekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const weekdayOf = (date) => new Date(Date.parse(date)).getUTCDay();
const steps = {
  ArrowLeft: (date) => addDays(date, -1),
  ArrowRight: (date) => addDays(date, 1),
  ArrowUp: (date) => addDays(date, -7),
  ArrowDown: (date) => addDays(date, 7),
  Home: (date) => addDays(date, -weekdayOf(date)),
  End: (date) => addDays(date, 6 - weekdayOf(date)),
  PageUp: (date) => addMonths(date, -1),
  PageDown: (date) => addMonths(date, 1),
};

// One month of days. Arrow keys move by day and week, Page Up and Page Down
// by month. Earlier days cannot be chosen.
function Calendar({ value, onChange }) {
  const today = getToday();
  const grid = useRef(null);
  const moved = useRef(false);
  const first = `${value.slice(0, 7)}-01`;
  const count = Number(addDays(addMonths(first, 1), -1).slice(8));
  const choose = (date) => onChange(date < today ? today : date);

  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    grid.current.querySelector('[aria-pressed="true"]')?.focus();
  }, [value]);

  function onKeyDown(event) {
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    moved.current = true;
    choose(step(value));
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Previous month"
          disabled={first <= today}
          onClick={() => choose(addMonths(first, -1))}
        >
          <ChevronLeft />
        </Button>
        <p aria-live="polite" className="text-sm font-semibold">
          {formatDate(first, { month: "long", year: "numeric" })}
        </p>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Next month"
          onClick={() => choose(addMonths(first, 1))}
        >
          <ChevronRight />
        </Button>
      </div>
      <div
        ref={grid}
        role="group"
        aria-label="Day"
        className={styles.days}
        onKeyDown={onKeyDown}
      >
        {weekdays.map((day) => (
          <small key={day} aria-hidden="true">
            {day}
          </small>
        ))}
        {Array.from({ length: count }, (_, index) => {
          const date = addDays(first, index);
          return (
            <button
              key={date}
              type="button"
              style={
                index ? undefined : { gridColumnStart: weekdayOf(date) + 1 }
              }
              aria-label={formatDate(date, { dateStyle: "full" })}
              aria-pressed={date === value}
              aria-current={date === today ? "date" : undefined}
              disabled={date < today}
              tabIndex={date === value ? 0 : -1}
              onClick={() => onChange(date)}
            >
              {index + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
