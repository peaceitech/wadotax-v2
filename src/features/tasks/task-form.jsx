"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useSave } from "@/hooks/use-save";
import { priorities } from "@/lib/constants";
import { formatDate, getToday } from "@/lib/dates";
import { priorityLabels, toOptions } from "@/lib/labels";
import { followUps } from "@/services";
import { useCaseChoice, useStaffOptions } from "./case-choice";

// Creates a staff task, or changes one (`task`). A task that belongs to other
// work, such as a check of the preparation, keeps its name.
export function TaskForm({ task, customer, openWork, engagementId }) {
  const { user, refresh, notify, closePanel } = useStaff();
  const { saving, error, save } = useSave();
  const staff = useStaffOptions();
  const choice = useCaseChoice({
    customer,
    openWork,
    engagementId,
    record: task,
  });
  const [values, setValues] = useState({
    task: task?.task ?? "",
    dueOn: task?.dueOn ?? getToday(),
    assignedTo: task ? task.assignedTo : user.data?.id,
    priority: task?.priority ?? "normal",
    remind: task?.remind ?? true,
  });
  const set = (key) => (value) => setValues({ ...values, [key]: value });
  const named = task && task.source !== "manual";

  async function submit(event) {
    event.preventDefault();
    const { task: name, assignedTo, ...rest } = values;
    const changes = {
      ...rest,
      ...(assignedTo && { assignedTo }),
      ...(!named && { task: name }),
    };
    const saved = await save((options) =>
      task
        ? followUps.update(
            { id: task.id, version: task.version, ...changes },
            options,
          )
        : followUps.create({ ...choice.value, ...changes }, options),
    );
    if (!saved) return;
    refresh();
    closePanel();
    notify(
      task ? "Task updated" : `Task created for ${formatDate(saved.dueOn)}`,
    );
  }
  const fields = error?.fields ?? {};
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {choice.field}
      {named ? (
        <p className="text-sm font-medium wrap-anywhere">{task.task}</p>
      ) : (
        <Field label="Task" error={fields.task}>
          {(control) => (
            <Input
              {...control}
              maxLength={180}
              autoComplete="off"
              placeholder="What needs to happen?"
              value={values.task}
              onChange={(event) => set("task")(event.target.value)}
            />
          )}
        </Field>
      )}
      <div className="grid gap-4 min-[480px]:grid-cols-2">
        <SelectField
          label="Assigned to"
          placeholder="Select a person"
          value={staff.length ? values.assignedTo : null}
          onChange={set("assignedTo")}
          options={staff}
          error={fields.assignedTo}
        />
        <SelectField
          label="Priority"
          value={values.priority}
          onChange={set("priority")}
          options={toOptions(priorities, priorityLabels)}
        />
        <Field label="Due date" error={fields.dueOn}>
          {(control) => (
            <Input
              {...control}
              type="date"
              value={values.dueOn}
              onChange={(event) => set("dueOn")(event.target.value)}
            />
          )}
        </Field>
      </div>
      <Label className="min-h-11 text-[13px] leading-snug font-normal">
        <Checkbox checked={values.remind} onCheckedChange={set("remind")} />
        Remind staff on the due date. The customer is not contacted.
      </Label>
      {error && !Object.keys(fields).length && <ErrorNotice error={error} />}
      <div className="flex justify-end gap-3 border-t pt-4">
        <Button variant="ghost" onClick={closePanel}>
          Cancel
        </Button>
        <Button
          type="submit"
          loading={saving}
          disabled={
            !choice.value || !values.dueOn || (!named && !values.task.trim())
          }
        >
          <Check data-icon="inline-start" />
          {task ? "Save changes" : "Create task"}
        </Button>
      </div>
    </form>
  );
}
