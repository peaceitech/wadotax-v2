"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircleQuestion, Quote } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { Notice } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ticketHref } from "@/features/staff-shell/navigation";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useCaseChoice } from "@/features/tasks/case-choice";
import { useSave } from "@/hooks/use-save";
import { channels, noticeKinds, ticketKinds } from "@/lib/constants";
import { formatMoment } from "@/lib/dates";
import {
  channelLabels,
  contactChannelLabels,
  noticeKindLabels,
  ticketKindLabels,
  toOptions,
} from "@/lib/labels";
import { tickets } from "@/services";

// A message by SMS arrives on the phone. The message itself is kept too.
const arrivedBy = { whatsapp: "whatsapp", email: "email" };

/*
 * Records a question or request of one customer, for a caller, a visitor or a
 * message of the inbox (`source`). No service has to exist for it.
 */
export function TicketForm({ customer, openWork, engagementId, source }) {
  const { refresh, notify, closePanel } = useStaff();
  const router = useRouter();
  const { saving, error, save } = useSave();
  const choice = useCaseChoice({ customer, openWork, engagementId });
  const [values, setValues] = useState({
    kind: "question",
    channel: source ? (arrivedBy[source.kind] ?? "phone") : "phone",
    subject: source?.subject ?? "",
    body: source?.body ?? "",
    noticeKind: null,
    customerDate: "",
    attach: false,
  });
  const set = (key) => (value) => setValues({ ...values, [key]: value });
  const fields = error?.fields ?? {};
  const letter = values.kind === "cra_letter";
  async function submit(event) {
    event.preventDefault();
    const { noticeKind, customerDate, attach, ...rest } = values;
    const made = await save((options) =>
      tickets.create(
        {
          ...choice.value,
          ...rest,
          activityId: source?.id ?? null,
          ...(letter && {
            noticeKind: noticeKind ?? "other",
            customerDate: customerDate || null,
            attach,
          }),
        },
        options,
      ),
    );
    if (!made) return;
    refresh();
    closePanel();
    notify(`${made.reference} recorded`);
    router.push(ticketHref(made.id));
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {choice.field}
      {source && (
        <Notice icon={Quote}>
          From the {contactChannelLabels[source.kind]} message of{" "}
          {formatMoment(source.occurredAt)}. The message stays linked.
        </Notice>
      )}
      <div className="grid gap-4 min-[480px]:grid-cols-2">
        <SelectField
          label="Type"
          value={values.kind}
          onChange={set("kind")}
          options={toOptions(ticketKinds, ticketKindLabels)}
        />
        <SelectField
          label="How it arrived"
          value={values.channel}
          onChange={set("channel")}
          disabled={Boolean(source)}
          options={toOptions(channels, channelLabels)}
        />
      </div>
      <Field label="Subject" error={fields.subject}>
        {(control) => (
          <Input
            {...control}
            maxLength={80}
            autoComplete="off"
            value={values.subject}
            onChange={(event) => set("subject")(event.target.value)}
          />
        )}
      </Field>
      <Field
        label="What the customer asks"
        hint="The customer can read this. Add private notes afterwards."
        error={fields.body}
      >
        {(control) => (
          <Textarea
            {...control}
            rows={4}
            maxLength={1000}
            value={values.body}
            onChange={(event) => set("body")(event.target.value)}
          />
        )}
      </Field>
      {letter && (
        <>
          <div className="grid gap-4 min-[480px]:grid-cols-2">
            <SelectField
              label="Type of notice"
              placeholder="Choose one"
              value={values.noticeKind}
              onChange={set("noticeKind")}
              options={toOptions(noticeKinds, noticeKindLabels)}
            />
            <Field
              label="Date the customer gave"
              hint="Not the deadline yet."
              error={fields.customerDate}
            >
              {(control) => (
                <Input
                  {...control}
                  type="date"
                  value={values.customerDate}
                  onChange={(event) => set("customerDate")(event.target.value)}
                />
              )}
            </Field>
          </div>
          <Label className="min-h-11 text-[13px] leading-snug font-normal">
            <Checkbox checked={values.attach} onCheckedChange={set("attach")} />
            Add a sample copy of the letter for review
          </Label>
        </>
      )}
      {error && !Object.keys(fields).length && <ErrorNotice error={error} />}
      <div className="flex justify-end gap-3 border-t pt-4">
        <Button variant="ghost" onClick={closePanel}>
          Cancel
        </Button>
        <Button type="submit" loading={saving} disabled={!choice.value}>
          <MessageCircleQuestion data-icon="inline-start" />
          Record request
        </Button>
      </div>
    </form>
  );
}
