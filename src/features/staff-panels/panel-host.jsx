"use client";

import { useState } from "react";
import { FormDialog } from "@/components/shared/form-dialog";
import { useStaff } from "@/features/staff-shell/staff-context";
import { CustomerPicker } from "./customer-picker";
import { HelpPanel } from "./help-panel";
import { StartPanel } from "./start-panel";

// Open with openPanel({ kind, ...values }) from any staff screen.
const panels = {
  "find-customer": { title: "Find a customer", Content: CustomerPicker },
  "choose-customer": { title: "Choose customer", Content: CustomerPicker },
  start: { title: "New service", Content: StartPanel, size: "large" },
  help: { title: "Help & shortcuts", Content: HelpPanel },
};

export function PanelHost({ panel }) {
  const { closePanel } = useStaff();
  // The last panel stays in place while it closes.
  const [shown, setShown] = useState(panel);
  if (panel && panel !== shown) setShown(panel);

  const { title, size, Content } = panels[shown?.kind] ?? {};
  return (
    <FormDialog
      open={Boolean(panel)}
      title={shown?.title ?? title}
      size={size}
      onClose={closePanel}
    >
      {Content && <Content key={JSON.stringify(shown)} {...shown} />}
    </FormDialog>
  );
}
