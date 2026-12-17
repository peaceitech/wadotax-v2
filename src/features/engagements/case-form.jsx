"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useSave } from "@/hooks/use-save";
import { accessModes, priorities } from "@/lib/constants";
import { accessModeLabels, priorityLabels, toOptions } from "@/lib/labels";
import { getStageAction } from "@/lib/workflow/engagements";
import { customers, engagements, notes } from "@/services";

const UNASSIGNED = "unassigned";
const newest = (loaded, saved) =>
  saved?.version > loaded.version ? saved : loaded;

/*
 * The fields belong to three records: the customer's access, the engagement
 * and a new note. `edits` holds only what staff changed, compared with the
 * latest records, so a retry after a partial failure skips what was saved.
 */
export function CaseForm({ staff, backHref, ...loaded }) {
  const { notify, refresh, can } = useStaff();
  const { saving, error, save } = useSave();
  // Saved here but perhaps not loaded again yet, for a quick retry.
  const [saves, setSaves] = useState({});
  const engagement = newest(loaded.engagement, saves.engagement);
  const customer = newest(loaded.customer, saves.customer);
  const [edits, setEdits] = useState({});
  const [note, setNote] = useState("");
  const set = (key) => (value) => setEdits({ ...edits, [key]: value });
  const problem = (key) => error?.fields[key];

  const { accessMode = customer.accessMode, ...work } = edits;
  const values = { ...engagement, ...work };
  const changes = Object.fromEntries(
    Object.entries(work).filter(([key, value]) => value !== engagement[key]),
  );
  const accessChanged = accessMode !== customer.accessMode;
  const workChanged = Object.keys(changes).length > 0;
  const changed = accessChanged || workChanged || note.trim() !== "";
  const action = getStageAction(engagement.status);

  async function submit(event) {
    event.preventDefault();
    let partly = false;
    const saved = await save(async (options) => {
      if (accessChanged) {
        const { id, version } = customer;
        const saved = await customers.update({ id, version, accessMode });
        setSaves((current) => ({ ...current, customer: saved }));
        partly = true;
      }
      if (workChanged) {
        const { id, version } = engagement;
        const saved = await engagements.update({ id, version, ...changes });
        setSaves((current) => ({ ...current, engagement: saved }));
        partly = true;
      }
      if (note.trim())
        await notes.create(
          {
            customerId: customer.id,
            engagementId: engagement.id,
            body: note,
          },
          options,
        );
      return true;
    });
    if (partly || saved) refresh();
    if (!saved) return;
    setEdits({});
    setNote("");
    notify(`${engagement.reference} updated`);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4 border-t pt-4 pb-3">
      <div className="grid items-start gap-4 min-[480px]:grid-cols-2">
        <SelectField
          label="Access"
          hint="For all of this customer’s services."
          value={accessMode}
          onChange={set("accessMode")}
          options={toOptions(accessModes, accessModeLabels)}
          disabled={!can("customers.change_access")}
          error={problem("accessMode")}
        />
        <SelectField
          label="Assigned to"
          hint={
            !can("engagements.reassign") && "Your role cannot reassign work."
          }
          value={values.assignedTo ?? UNASSIGNED}
          onChange={(id) => set("assignedTo")(id === UNASSIGNED ? null : id)}
          options={[
            ...staff
              .filter(
                (person) => person.active || person.id === values.assignedTo,
              )
              .map(({ id, displayName }) => ({
                value: id,
                label: displayName,
              })),
            { value: UNASSIGNED, label: "Unassigned" },
          ]}
          disabled={!can("engagements.reassign")}
          error={problem("assignedTo")}
        />
        <Field label="Next action due" error={problem("dueOn")}>
          {(control) => (
            <Input
              {...control}
              type="date"
              disabled={!can("engagements.update")}
              value={values.dueOn ?? ""}
              onChange={(event) => set("dueOn")(event.target.value || null)}
            />
          )}
        </Field>
        <SelectField
          label="Priority"
          hint={
            !can("engagements.set_priority") &&
            "Your role cannot change priority."
          }
          value={values.priority}
          onChange={set("priority")}
          options={toOptions(priorities, priorityLabels)}
          disabled={!can("engagements.set_priority")}
          error={problem("priority")}
        />
      </div>
      {action && can("engagements.update") && (
        <Label className="min-h-11 rounded-lg bg-soft px-3 leading-snug">
          <Checkbox
            checked={values.stage === action.stage}
            onCheckedChange={(checked) =>
              set("stage")(checked ? action.stage : engagement.stage)
            }
          />
          {action.label}
        </Label>
      )}
      {can("notes.create") && (
        <Field label="Internal note (optional)" error={problem("body")}>
          {(control) => (
            <Textarea
              {...control}
              maxLength={500}
              placeholder="Never enter a SIN or password"
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          )}
        </Field>
      )}
      {error && <ErrorNotice error={error} />}
      <div className="flex justify-end gap-3 border-t pt-4">
        <ButtonLink variant="ghost" href={backHref}>
          Cancel
        </ButtonLink>
        <Button type="submit" loading={saving} disabled={!changed}>
          <Check data-icon="inline-start" />
          Save changes
        </Button>
      </div>
    </form>
  );
}
