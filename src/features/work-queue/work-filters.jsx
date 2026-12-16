"use client";

import { useState } from "react";
import { FormDialog } from "@/components/shared/form-dialog";
import { SelectField } from "@/components/shared/field";
import { Button } from "@/components/ui/button";
import { useRequest } from "@/hooks/use-request";
import {
  accessModes,
  dueWindows,
  engagementStatuses,
  serviceTypes,
} from "@/lib/constants";
import { getToday } from "@/lib/dates";
import {
  accessModeLabels,
  dueWindowLabels,
  serviceLabels,
  toOptions,
  workStatusLabels,
} from "@/lib/labels";
import { staffUsers } from "@/services";

const ANY = "any";

function getFields(staff) {
  const year = Number(getToday().slice(0, 4));
  return [
    {
      key: "ownerId",
      label: "Owner",
      any: "All owners",
      options: staff.map(({ id, displayName }) => ({
        value: id,
        label: displayName,
      })),
    },
    {
      key: "service",
      label: "Service",
      any: "All services",
      options: toOptions(serviceTypes, serviceLabels),
    },
    {
      key: "taxYear",
      label: "Year",
      any: "All years",
      options: [0, 1, 2, 3].map((age) => ({
        value: year - age,
        label: String(year - age),
      })),
    },
    {
      key: "status",
      label: "Status",
      any: "All statuses",
      options: toOptions(engagementStatuses, workStatusLabels),
    },
    {
      key: "due",
      label: "Deadline",
      any: "Any deadline",
      options: toOptions(dueWindows, dueWindowLabels),
    },
    {
      key: "accessMode",
      label: "Access",
      any: "All access modes",
      options: toOptions(accessModes, accessModeLabels),
    },
  ];
}

// `fixed` lists the filters that the page itself sets. They are not shown.
export function WorkFilters({ open, filters, fixed, onApply, onClose }) {
  return (
    <FormDialog open={open} title="Filter work" onClose={onClose}>
      <FilterForm filters={filters} fixed={fixed} onApply={onApply} />
    </FormDialog>
  );
}

function FilterForm({ filters, fixed, onApply }) {
  const [draft, setDraft] = useState(filters);
  const staff = useRequest((signal) => staffUsers.list({}, { signal }));
  const fields = getFields(staff.data?.items ?? []).filter(
    ({ key }) => !fixed.includes(key),
  );
  function change(key, value) {
    const next = { ...draft };
    if (value === ANY) delete next[key];
    else next[key] = value;
    setDraft(next);
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onApply(draft);
      }}
    >
      <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
        {fields.map(({ key, label, any, options }) => (
          <SelectField
            key={key}
            label={label}
            value={draft[key] ?? ANY}
            onChange={(value) => change(key, value)}
            options={[{ value: ANY, label: any }, ...options]}
          />
        ))}
      </div>
      <div className="mt-6 flex justify-between gap-3 border-t pt-4">
        <Button variant="ghost" onClick={() => onApply({})}>
          Reset filters
        </Button>
        <Button type="submit">Apply filters</Button>
      </div>
    </form>
  );
}
