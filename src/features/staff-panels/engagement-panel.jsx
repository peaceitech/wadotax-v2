"use client";

import { useState } from "react";
import { Check, ClipboardCheck } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { CardSkeleton } from "@/components/shared/loading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useStaff } from "@/features/staff-shell/staff-context";
import { StatusBadge } from "@/features/work-queue/status-badge";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { priorities } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import {
  accessModeLabels,
  channelLabels,
  nextActionHelp,
  priorityLabels,
  serviceLabels,
  toOptions,
} from "@/lib/labels";
import { getStageAction, usesPeriod } from "@/lib/workflow/engagements";
import { getNextAction } from "@/lib/workflow/work-queue";
import { engagements, staffUsers } from "@/services";
import { Facts } from "./facts";
import { RecordDetail, RecordList } from "./record-list";

const UNASSIGNED = "unassigned";
const fullDate = { month: "short", day: "numeric", year: "numeric" };

function getPeriodFact({ service, taxYear, periodStart, periodEnd }) {
  if (!usesPeriod(service)) return ["Year", taxYear];
  const label = service === "corporate_t2" ? "Fiscal period" : "Period";
  if (!periodStart) return [label, "Not confirmed"];
  const [start, end] = [periodStart, periodEnd].map((date) =>
    formatDate(date, fullDate),
  );
  return [label, `${start} to ${end}`];
}

/*
 * Assignment, deadline and next step for one engagement. Intake, documents and
 * notes belong to the engagement page, which is a later module.
 */
export function EngagementPanel({ engagementId }) {
  const { openPanel, revision } = useStaff();
  const { data, error, reload } = useRequest(async (signal) => {
    const [engagement, staff] = await Promise.all([
      engagements.get({ id: engagementId }, { signal }),
      staffUsers.list({}, { signal }),
    ]);
    return { engagement, staff: staff.items };
  }, `${engagementId} ${revision}`);
  if (error) return <ErrorNotice error={error} onRetry={reload} />;
  if (!data) return <CardSkeleton label="Loading engagement" />;

  const { engagement, staff } = data;
  const { customer } = engagement;
  return (
    <>
      <div className="rounded-xl bg-soft">
        <RecordList
          label="Customer"
          items={[
            {
              id: customer.id,
              onSelect: () =>
                openPanel({ kind: "customer", customerId: customer.id }),
              content: (
                <>
                  {customer.displayName}
                  <RecordDetail>
                    {customer.reference} · Customer summary
                  </RecordDetail>
                </>
              ),
            },
          ]}
        />
      </div>
      <div className="mt-5 flex items-start justify-between gap-3">
        <h3 className="text-[15px] font-semibold">
          {serviceLabels[engagement.service]}
          <RecordDetail>{engagement.reference}</RecordDetail>
        </h3>
        {engagement.closedAt ? (
          <Badge variant="secondary">Closed</Badge>
        ) : (
          <StatusBadge
            status={engagement.status}
            priority={engagement.priority}
          />
        )}
      </div>
      <Facts
        items={[
          getPeriodFact(engagement),
          ["Access", accessModeLabels[customer.accessMode]],
          ["First contact", channelLabels[engagement.intakeChannel]],
          ["Identity", customer.identityVerified ? "Verified" : "Not verified"],
        ]}
      />
      {!engagement.closedAt && (
        <AssignmentForm
          key={engagement.version}
          engagement={engagement}
          staff={staff}
        />
      )}
    </>
  );
}

function AssignmentForm({ engagement, staff }) {
  const { closePanel, notify, refresh } = useStaff();
  const { saving, error, save } = useSave();
  const [values, setValues] = useState({
    assignedTo: engagement.assignedTo,
    dueOn: engagement.dueOn,
    priority: engagement.priority,
  });
  const set = (key, value) => setValues({ ...values, [key]: value });
  const changes = Object.fromEntries(
    Object.entries(values).filter(([key, value]) => value !== engagement[key]),
  );
  const changed = Object.keys(changes).length > 0;
  const action = getStageAction(engagement.status);

  async function submit(extra = {}) {
    const { id, version, reference } = engagement;
    const saved = await save(() =>
      engagements.update({ id, version, ...changes, ...extra }),
    );
    if (!saved) return;
    refresh();
    closePanel();
    notify(`${reference} updated`);
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <p className="flex gap-2.5 rounded-lg bg-info-surface/60 p-3.5 text-[13px] leading-relaxed dark:bg-info-surface/40">
        <ClipboardCheck
          aria-hidden="true"
          className="mt-0.5 size-4.5 shrink-0 text-info"
        />
        {nextActionHelp[getNextAction(engagement)]}
      </p>
      <div className="grid gap-4 min-[400px]:grid-cols-2">
        <SelectField
          label="Assigned to"
          value={values.assignedTo ?? UNASSIGNED}
          onChange={(id) => set("assignedTo", id === UNASSIGNED ? null : id)}
          options={[
            ...staff.map(({ id, displayName }) => ({
              value: id,
              label: displayName,
            })),
            { value: UNASSIGNED, label: "Unassigned" },
          ]}
          error={error?.fields.assignedTo}
        />
        <Field label="Next action due" error={error?.fields.dueOn}>
          {(control) => (
            <Input
              {...control}
              type="date"
              value={values.dueOn ?? ""}
              onChange={(event) => set("dueOn", event.target.value || null)}
            />
          )}
        </Field>
      </div>
      <SelectField
        label="Priority"
        value={values.priority}
        onChange={(priority) => set("priority", priority)}
        options={toOptions(priorities, priorityLabels)}
      />
      {error && <ErrorNotice error={error} />}
      <div className="flex flex-wrap justify-end gap-3 border-t pt-4">
        {action && (
          <Button
            variant="outline"
            disabled={saving}
            onClick={() => submit({ stage: action.stage })}
          >
            {action.label}
          </Button>
        )}
        <Button type="submit" disabled={!changed} loading={saving}>
          <Check data-icon="inline-start" />
          Save changes
        </Button>
      </div>
    </form>
  );
}
