"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useSave } from "@/hooks/use-save";
import { paymentMethods } from "@/lib/constants";
import { getToday } from "@/lib/dates";
import { paymentMethodLabels, toOptions } from "@/lib/labels";
import { formatMoney, parseMoney, toAmountText } from "@/lib/money";
import { invoices } from "@/services";

// Money that was already received, in part or in full. Nothing is charged.
export function PaymentForm({ invoice, onDone }) {
  const { refresh, notify } = useStaff();
  const { saving, error, save } = useSave();
  const { id, version, balanceCents } = invoice;
  const [values, setValues] = useState({
    amount: toAmountText(balanceCents),
    method: "e_transfer",
    reference: "",
    receivedOn: getToday(),
  });
  const change = (name) => (value) => setValues({ ...values, [name]: value });
  const fields = error?.fields ?? {};
  const amountCents = parseMoney(values.amount);
  const left = amountCents === null ? null : balanceCents - amountCents;

  async function submit(event) {
    event.preventDefault();
    const { method, reference, receivedOn } = values;
    const saved = await save((options) =>
      invoices.recordPayment(
        { id, version, amountCents, method, reference, receivedOn },
        options,
      ),
    );
    if (!saved) return;
    refresh();
    notify(
      saved.status === "paid"
        ? `${saved.reference} is paid in full`
        : `${formatMoney(amountCents)} recorded`,
    );
    onDone();
  }
  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      <dl className="grid grid-cols-2 gap-3 rounded-xl bg-soft p-4 text-xs text-muted-foreground">
        {[
          ["Balance due", formatMoney(balanceCents)],
          [
            "Balance after this",
            left === null || left < 0 ? "—" : formatMoney(left),
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className="mt-0.5 text-lg font-semibold text-foreground">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-4 min-[480px]:grid-cols-2">
        <Field
          label="Amount (CAD)"
          error={
            left < 0 ? "This is more than the balance due." : fields.amountCents
          }
        >
          {(control) => (
            <Input
              {...control}
              inputMode="decimal"
              autoComplete="off"
              value={values.amount}
              onChange={(event) => change("amount")(event.target.value)}
            />
          )}
        </Field>
        <Field label="Date received" error={fields.receivedOn}>
          {(control) => (
            <Input
              {...control}
              type="date"
              max={getToday()}
              value={values.receivedOn}
              onChange={(event) => change("receivedOn")(event.target.value)}
            />
          )}
        </Field>
        <SelectField
          label="Method"
          value={values.method}
          onChange={change("method")}
          error={fields.method}
          options={toOptions(paymentMethods, paymentMethodLabels)}
        />
        <Field
          label={
            values.method === "cash" ? "Reference (optional)" : "Reference"
          }
          error={fields.reference}
        >
          {(control) => (
            <Input
              {...control}
              autoComplete="off"
              maxLength={40}
              value={values.reference}
              onChange={(event) => change("reference")(event.target.value)}
            />
          )}
        </Field>
      </div>
      <p className="text-xs text-muted-foreground">
        Demonstration only. This records a payment and charges nobody. Never
        enter a card number.
      </p>
      {error && <ErrorNotice error={error} />}
      <div className="flex justify-end gap-3 border-t pt-4">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button
          type="submit"
          loading={saving}
          disabled={!amountCents || left < 0}
        >
          <Check data-icon="inline-start" />
          Record payment
        </Button>
      </div>
    </form>
  );
}
