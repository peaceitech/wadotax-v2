"use client";

import { SelectField } from "@/components/shared/field";
import { useRequest } from "@/hooks/use-request";
import { requirementStatusLabels } from "@/lib/labels";
import { documentRequirements } from "@/services";

// The checklist of one case, or an empty list until a case is chosen.
export const useRequirements = (engagementId) =>
  useRequest(
    async (signal) =>
      engagementId
        ? (await documentRequirements.list({ engagementId }, { signal })).items
        : [],
    engagementId ?? "none",
  );

// Which item of the checklist a document answers.
export function RequirementSelect({ items, value, onChange, error }) {
  return (
    <SelectField
      label="Document type"
      placeholder={items ? "Choose a document" : "Loading"}
      value={value}
      onChange={onChange}
      error={error}
      disabled={!items}
      options={(items ?? []).map(({ key, label, status }) => ({
        value: key,
        label:
          status === "missing"
            ? label
            : `${label} · ${requirementStatusLabels[status]}`,
      }))}
    />
  );
}
