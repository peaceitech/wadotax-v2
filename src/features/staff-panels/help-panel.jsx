"use client";

import { RotateCcw } from "lucide-react";
import { SelectField } from "@/components/shared/field";
import { Button } from "@/components/ui/button";
import { useStaff } from "@/features/staff-shell/staff-context";
import { staffRoles } from "@/lib/constants";
import { staffRoleLabels, toOptions } from "@/lib/labels";
import { isFictional, previewRole, resetFictionalData } from "@/services";

const topics = [
  [
    "Help a customer",
    "Press Ctrl or ⌘ + K anywhere to find a customer by name, ID, phone or email. Their page shows the next step, open work, documents, messages and billing in one place. Create a new customer only after checking for a match.",
  ],
  [
    "Manage your work",
    "Open any number on the dashboard to see the records behind it. Select a name to open the customer, or the next action to open the case. Back returns you to the same search and page. Select a column heading to sort, again to reverse, and a third time to return to priority order.",
  ],
  [
    "Personalize the dashboard",
    "Customize lets you reorder cards and sections. Drag a handle, use the arrow buttons, or hold Alt and press an arrow key on a handle. Only display settings are saved in this browser.",
  ],
];

export function HelpPanel() {
  const { user, refresh, closePanel, notify, beforeLeaveRef } = useStaff();
  async function reset() {
    if (beforeLeaveRef.current?.() === false) return;
    await resetFictionalData();
    user.reload();
    refresh();
    closePanel();
    notify("Demo data reset");
  }
  async function showRole(role) {
    if (beforeLeaveRef.current?.() === false) return;
    await previewRole(role);
    user.reload();
    refresh();
    notify(`Demo: showing the workspace as ${staffRoleLabels[role]}`);
  }
  return (
    <div className="space-y-5">
      {topics.map(([title, text]) => (
        <section key={title}>
          <h3 className="font-semibold">{title}</h3>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
            {text}
          </p>
        </section>
      ))}
      {isFictional && (
        <section>
          <h3 className="font-semibold">About this demonstration</h3>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
            All people and cases are fictional. Chart history is invented, and
            only its last point is calculated from the cases. There is no
            sign-in, so roles are shown for demonstration and protect nothing.
            What each role may do is a proposal. Messages, file uploads and tax
            filing are not connected.
          </p>
          {user.data && (
            <SelectField
              label="Preview another role (demonstration)"
              className="mt-4"
              value={user.data.roles[0]}
              onChange={showRole}
              options={toOptions(staffRoles, staffRoleLabels)}
            />
          )}
          <Button variant="outline" className="mt-4" onClick={reset}>
            <RotateCcw data-icon="inline-start" />
            Reset demo data
          </Button>
        </section>
      )}
    </div>
  );
}
