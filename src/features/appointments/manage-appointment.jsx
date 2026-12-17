"use client";

import { useState } from "react";
import { CalendarCheck, CalendarClock, CalendarX, Check } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Identity } from "@/components/shared/identity";
import { Details } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useSave } from "@/hooks/use-save";
import { formatDate } from "@/lib/dates";
import { appointmentKindLabels, getWorkLabel } from "@/lib/labels";
import { appointments } from "@/services";
import { AppointmentForm } from "./appointment-form";

// Completes, moves or cancels one booked appointment.
export function ManageAppointment({ appointment }) {
  const { refresh, notify, closePanel } = useStaff();
  const { saving, error, save } = useSave();
  const [step, setStep] = useState("menu");
  if (step === "move")
    return (
      <AppointmentForm
        appointment={appointment}
        onCancel={() => setStep("menu")}
      />
    );
  const { id, version, customer, engagement, date, time, kind } = appointment;
  async function finish(action, message) {
    const saved = await save((options) =>
      appointments[action]({ id, version }, options),
    );
    if (!saved) return;
    refresh();
    closePanel();
    notify(message);
  }
  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-soft p-3.5">
        <Identity
          name={customer.displayName}
          reference={[
            customer.reference,
            engagement && getWorkLabel(engagement),
          ]
            .filter(Boolean)
            .join(" · ")}
        />
      </div>
      <Details
        className="divide-y"
        items={[
          ["Date", formatDate(date, { dateStyle: "full" })],
          ["Time in Toronto", `${time}, 30 minutes`],
          ["Visit type", appointmentKindLabels[kind]],
          ["With", appointment.ownerName],
          [
            "Customer",
            appointment.confirmedAt ? "Confirmed" : "Not confirmed yet",
          ],
        ]}
      />
      {error && <ErrorNotice error={error} />}
      {step === "cancel" ? (
        <>
          <p className="text-[13px] leading-relaxed">
            The time becomes free, and its preparation task and reminder end.
            Other tasks stay. The customer is not notified.
          </p>
          <div className="flex justify-end gap-3 border-t pt-4">
            <Button variant="ghost" onClick={() => setStep("menu")}>
              Keep it
            </Button>
            <Button
              variant="destructive"
              loading={saving}
              onClick={() => finish("cancel", "Appointment cancelled")}
            >
              Cancel appointment
            </Button>
          </div>
        </>
      ) : (
        <div className="grid gap-2.5 border-t pt-4">
          <Button
            loading={saving}
            disabled={!appointment.mayComplete}
            onClick={() => finish("complete", "Appointment completed")}
          >
            <Check data-icon="inline-start" />
            Mark completed
          </Button>
          {!appointment.mayComplete && (
            <p className="text-center text-xs text-muted-foreground">
              Available on the day of the appointment.
            </p>
          )}
          {!appointment.confirmedAt && (
            <Button
              variant="outline"
              disabled={saving}
              onClick={() => finish("confirm", "Confirmation recorded")}
            >
              <CalendarCheck data-icon="inline-start" />
              Customer confirmed
            </Button>
          )}
          <Button
            variant="outline"
            disabled={saving}
            onClick={() => setStep("move")}
          >
            <CalendarClock data-icon="inline-start" />
            Change time or person
          </Button>
          <Button
            variant="ghost"
            className="text-destructive"
            disabled={saving}
            onClick={() => setStep("cancel")}
          >
            <CalendarX data-icon="inline-start" />
            Cancel appointment
          </Button>
        </div>
      )}
    </div>
  );
}
