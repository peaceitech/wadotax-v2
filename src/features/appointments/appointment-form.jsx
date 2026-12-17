"use client";

import { useState } from "react";
import { CalendarCheck, CalendarPlus } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useCaseChoice, useStaffOptions } from "@/features/tasks/case-choice";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { appointmentKinds } from "@/lib/constants";
import { addDays, formatDate, getToday } from "@/lib/dates";
import { appointmentKindLabels, slotLabels, toOptions } from "@/lib/labels";
import { isWorkday, toWorkday } from "@/lib/workflow/appointments";
import { appointments } from "@/services";
import styles from "./appointments.module.css";

// Books a visit or call, or moves one (`appointment`).
export function AppointmentForm({
  appointment,
  customer,
  openWork,
  engagementId,
  date,
  onCancel,
}) {
  const { user, refresh, notify, closePanel } = useStaff();
  const { saving, error, save } = useSave();
  const staff = useStaffOptions();
  const choice = useCaseChoice({
    customer,
    openWork,
    engagementId,
    record: appointment,
  });
  const [values, setValues] = useState({
    kind: appointment?.kind ?? "office",
    assignedTo: appointment?.assignedTo ?? user.data?.id,
    date:
      appointment?.date ??
      (date > getToday() ? date : toWorkday(addDays(getToday(), 1))),
    time: appointment?.time ?? null,
  });
  const set = (key) => (value) =>
    setValues({
      ...values,
      [key]: value,
      // A time is free for one day and one person.
      ...(["date", "assignedTo"].includes(key) && { time: null }),
    });

  async function submit(event) {
    event.preventDefault();
    const saved = await save((options) =>
      appointment
        ? appointments.move(
            { id: appointment.id, version: appointment.version, ...values },
            options,
          )
        : appointments.create({ ...choice.value, ...values }, options),
    );
    // A refused time may have been taken a moment ago. Show what is free now.
    refresh();
    if (!saved) return;
    closePanel();
    notify(
      `${appointment ? "Moved to" : "Booked for"} ${formatDate(saved.date)}, ${saved.time}. Nobody was notified.`,
    );
  }
  const fields = error?.fields ?? {};
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {choice.field}
      <div className="grid gap-4 min-[480px]:grid-cols-2">
        <SelectField
          label="Assigned to"
          placeholder="Select a person"
          value={staff.length ? values.assignedTo : null}
          onChange={set("assignedTo")}
          options={staff}
          error={fields.assignedTo}
        />
        <Field label="Date" error={fields.date}>
          {(control) => (
            <Input
              {...control}
              type="date"
              min={getToday()}
              value={values.date}
              onChange={(event) => set("date")(event.target.value)}
            />
          )}
        </Field>
      </div>
      <SegmentedControl
        label="Visit type"
        value={values.kind}
        onChange={set("kind")}
        options={toOptions(appointmentKinds, appointmentKindLabels)}
        className="flex [&>button]:flex-1"
      />
      {values.date && values.assignedTo && (
        <Times
          query={{
            date: values.date,
            assignedTo: values.assignedTo,
            customerId: choice.value?.customerId ?? null,
            ...(appointment && { exceptId: appointment.id }),
          }}
          value={values.time}
          onChange={set("time")}
          error={fields.time}
        />
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">
        30 minutes. The staff member gets a preparation task. No invitation or
        reminder is sent. Sample opening hours.
      </p>
      {error && (!Object.keys(fields).length || fields.channel) && (
        <ErrorNotice error={error} />
      )}
      <div className="flex justify-end gap-3 border-t pt-4">
        <Button variant="ghost" onClick={onCancel ?? closePanel}>
          {onCancel ? "Back" : "Cancel"}
        </Button>
        <Button
          type="submit"
          loading={saving}
          disabled={!choice.value || !values.time}
        >
          {appointment ? (
            <CalendarCheck data-icon="inline-start" />
          ) : (
            <CalendarPlus data-icon="inline-start" />
          )}
          {appointment ? "Save new time" : "Book appointment"}
        </Button>
      </div>
    </form>
  );
}

// The times of one day. Those that cannot be chosen say why.
function Times({ query, value, onChange, error }) {
  const { revision } = useStaff();
  const request = useRequest(
    (signal) => appointments.getDay(query, { signal }),
    `${JSON.stringify(query)} ${revision}`,
  );
  const times = request.data?.times ?? [];
  const taken = [
    ...new Set(
      times
        .map(({ reason }) => reason)
        .filter((reason) => reason && reason !== "past"),
    ),
  ];
  return (
    <div role="group" aria-label="Time in Toronto">
      <p className="mb-2 text-sm font-medium">Time in Toronto</p>
      {request.error ? (
        <ErrorNotice error={request.error} onRetry={request.reload} />
      ) : !isWorkday(query.date) ? (
        <p className="text-[13px] text-warning">
          Choose a weekday. The office is closed on weekends.
        </p>
      ) : (
        <div className={styles.times} aria-busy={!request.data}>
          {times.map(({ time, reason }) => (
            <button
              key={time}
              type="button"
              aria-pressed={time === value}
              aria-label={reason ? `${time}, ${slotLabels[reason]}` : time}
              title={reason ? slotLabels[reason] : undefined}
              disabled={Boolean(reason)}
              data-reason={reason ?? undefined}
              onClick={() => onChange(time)}
            >
              {time}
            </button>
          ))}
        </div>
      )}
      {error ? (
        <p role="alert" className="mt-2 text-xs font-medium text-destructive">
          {error}
        </p>
      ) : (
        taken.length > 0 && (
          <p className="mt-2 text-xs text-muted-foreground">
            Crossed out:{" "}
            {taken.map((item) => slotLabels[item].toLowerCase()).join(", ")}.
          </p>
        )
      )}
    </div>
  );
}
