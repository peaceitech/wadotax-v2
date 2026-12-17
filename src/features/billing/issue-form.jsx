"use client";

import { useState } from "react";
import { Stamp } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useSave } from "@/hooks/use-save";
import { formatMoney } from "@/lib/money";
import { invoices } from "@/services";
import { formatDay } from "./parts";

// The last step before an invoice is fixed. `invoice` is a saved draft.
export function IssueForm({ invoice, onSaved, onCancel }) {
  const { refresh, notify } = useStaff();
  const { saving, error, save } = useSave();
  const [confirmed, setConfirmed] = useState(false);
  const { id, version, totalCents, dueOn, billTo } = invoice;
  // What the draft still needs, in the words of the server.
  const missing = Object.values(error?.fields ?? {});
  async function issue(event) {
    event.preventDefault();
    const issued = await save((options) =>
      invoices.issue({ id, version, confirmed }, options),
    );
    if (!issued) return;
    refresh();
    notify(`${issued.reference} issued. Nothing was sent.`);
    onSaved(issued);
  }
  return (
    <form noValidate onSubmit={issue} className="space-y-4">
      <div className="rounded-xl bg-soft p-4">
        <p className="text-[13px] text-muted-foreground">
          {billTo.name} · Due {formatDay(dueOn)}
        </p>
        <p className="mt-1 text-2xl font-semibold tracking-tight">
          {formatMoney(totalCents)}
        </p>
      </div>
      <Label className="min-h-11 items-start gap-3 py-1.5 text-[13px] leading-relaxed font-normal">
        <Checkbox
          checked={confirmed}
          onCheckedChange={setConfirmed}
          className="mt-0.5"
        />
        <span>
          I checked the customer, the items and the total. An issued invoice
          cannot be changed.
        </span>
      </Label>
      <p className="text-xs text-muted-foreground">
        Demonstration only. The invoice is not sent to anyone.
      </p>
      {missing.length > 0 ? (
        <p role="alert" className="text-[13px] font-medium text-destructive">
          {missing.join(" ")}
        </p>
      ) : (
        error && <ErrorNotice error={error} />
      )}
      <div className="flex justify-end gap-3 border-t pt-4">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={saving} disabled={!confirmed}>
          <Stamp data-icon="inline-start" />
          Issue invoice
        </Button>
      </div>
    </form>
  );
}
