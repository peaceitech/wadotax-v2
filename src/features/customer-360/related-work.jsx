"use client";

import { useState } from "react";
import { SelectField } from "@/components/shared/field";
import { getWorkLabel } from "@/lib/labels";

const GENERAL = "general";

// Which of the customer's services an entry is about. It starts with the most
// urgent open one, or with `first`: a case, or null for none. Spread the result into <RelatedWork />.
export function useRelatedWork(openWork, first = openWork[0]?.id) {
  const [chosen, setChosen] = useState(first ?? GENERAL);
  return {
    openWork,
    chosen,
    setChosen,
    engagementId: chosen === GENERAL ? null : chosen,
  };
}

export function RelatedWork({ openWork, chosen, setChosen, className }) {
  return (
    <SelectField
      label="Related work"
      className={className}
      value={chosen}
      onChange={setChosen}
      options={[
        ...openWork.map((item) => ({
          value: item.id,
          label: `${getWorkLabel(item)} · ${item.reference}`,
        })),
        { value: GENERAL, label: "General, no service" },
      ]}
    />
  );
}
