"use client";

import { useState } from "react";
import { FormDialog } from "@/components/shared/form-dialog";
import { AppointmentForm } from "@/features/appointments/appointment-form";
import { ManageAppointment } from "@/features/appointments/manage-appointment";
import { GuestLinkForm } from "@/features/guest-links/guest-link-form";
import { useStaff } from "@/features/staff-shell/staff-context";
import { ReceiveForm } from "@/features/documents/receive-form";
import { ReleaseForm } from "@/features/documents/releases";
import { RequestPanel } from "@/features/documents/request-form";
import { StartForCustomer } from "@/features/start-service/start-for-customer";
import { TaskForm } from "@/features/tasks/task-form";
import { TicketForm } from "@/features/tickets/ticket-form";
import { CustomerPicker } from "./customer-picker";
import { HelpPanel } from "./help-panel";

// Open with openPanel({ kind, ...values }) from any staff screen. `Dialog`
// brings its own dialog because its title and steps change.
const panels = {
  "find-customer": { title: "Find a customer", Content: CustomerPicker },
  start: { Dialog: StartForCustomer },
  "receive-document": { title: "Receive documents", Content: ReceiveForm },
  "request-documents": { title: "Request documents", Content: RequestPanel },
  release: { title: "Release a copy", Content: ReleaseForm },
  ticket: { title: "New request", Content: TicketForm },
  // { task } changes one. Otherwise { customer, openWork, engagementId }, or
  // nothing to choose a case first.
  task: {
    title: ({ task }) => (task ? "Edit task" : "New task"),
    Content: TaskForm,
  },
  appointment: { title: "Book an appointment", Content: AppointmentForm },
  "manage-appointment": {
    title: "Manage appointment",
    Content: ManageAppointment,
  },
  "guest-link": { title: "Create a guest link", Content: GuestLinkForm },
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
    <FormDialog
      open={Boolean(panel)}
      title={typeof title === "function" ? title(shown.panel) : title}
      onClose={closePanel}
    >
      {Content && <Content key={shown.count} {...shown.panel} />}
    </FormDialog>
  );
}
