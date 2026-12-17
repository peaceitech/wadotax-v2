"use client";

import { useState } from "react";
import { FormDialog } from "@/components/shared/form-dialog";
import { useStaff } from "@/features/staff-shell/staff-context";
import { StartForCustomer } from "@/features/start-service/start-for-customer";
import { CustomerPicker } from "./customer-picker";
import { HelpPanel } from "./help-panel";

// Open with openPanel({ kind, ...values }) from any staff screen. `Dialog`
// brings its own dialog because its title and steps change.
const panels = {
  "find-customer": { title: "Find a customer", Content: CustomerPicker },
  start: { Dialog: StartForCustomer },
  help: { title: "Help & shortcuts", Content: HelpPanel },
};

export function PanelHost({ panel }) {
  const { closePanel } = useStaff();
  // The last panel stays in place while it closes. Opening counts up, so that
  // a closed form never comes back with its old draft.
  const [shown, setShown] = useState({ panel, count: 0 });
  if (panel && panel !== shown.panel)
    setShown({ panel, count: shown.count + 1 });

  const { title, Content, Dialog } = panels[shown.panel?.kind] ?? {};
  if (Dialog)
    return (
      <Dialog
        key={shown.count}
        {...shown.panel}
        open={Boolean(panel)}
        onClose={closePanel}
      />
    );
  return (
    <FormDialog open={Boolean(panel)} title={title} onClose={closePanel}>
      {Content && <Content key={shown.count} {...shown.panel} />}
    </FormDialog>
  );
}
