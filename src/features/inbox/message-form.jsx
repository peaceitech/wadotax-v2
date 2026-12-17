"use client";

import { useState } from "react";
import { NotebookPen, PhoneCall, Send } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useSave } from "@/hooks/use-save";
import { contactChannelLabels } from "@/lib/labels";
import { communications, notes } from "@/services";

const outcomes = ["Answered", "No answer", "Callback requested"];

/*
 * Writes one entry for one customer: a WhatsApp, SMS or email message, a call
 * outcome or a private note ("note"). `draft` is { subject, body }, kept by
 * the caller, so that text for one channel never moves to another.
 * `templates` replaces free text when WhatsApp no longer allows it.
 * `children` says who receives it.
 */
export function MessageForm({
  customerId,
  engagementId,
  channel,
  templates,
  draft,
  onDraft,
  children,
}) {
  const { refresh, notify } = useStaff();
  const { saving, error, save } = useSave();
  const [templateKey, setTemplateKey] = useState(templates?.[0].key);
  const [outcome, setOutcome] = useState("");
  const isNote = channel === "note";
  const isCall = channel === "phone";
  const name = contactChannelLabels[channel];
  const template = templates?.find(({ key }) => key === templateKey);
  const body = isCall ? outcome : template ? template.body : draft.body;
  const ready =
    body.trim() && (channel !== "email" || Boolean(draft.subject.trim()));

  async function submit(event) {
    event.preventDefault();
    if (!ready) return;
    const entry = { customerId, engagementId };
    const saved = await save((options) =>
      isNote
        ? notes.create({ ...entry, body }, options)
        : communications.create(
            {
              ...entry,
              channel,
              ...(template ? { templateKey } : { body }),
              ...(channel === "email" && { subject: draft.subject }),
            },
            options,
          ),
    );
    if (!saved) return;
    if (!template) onDraft({ subject: "", body: "" });
    setOutcome("");
    refresh();
    notify(
      isNote
        ? "Private note saved"
        : isCall
          ? "Call logged in the demo. No call was placed."
          : "Logged in the demo. Nothing was sent.",
    );
  }

  const text = (label, limit, placeholder) => (
    <Textarea
      aria-label={label}
      aria-invalid={Boolean(error?.fields.body) || undefined}
      placeholder={placeholder}
      maxLength={limit}
      readOnly={saving}
      value={draft.body}
      onChange={(event) => onDraft({ body: event.target.value })}
    />
  );
  return (
    <form onSubmit={submit} noValidate className="space-y-3 py-3.5">
      {children}
      {isCall ? (
        <SelectField
          label="Call outcome"
          placeholder="Choose what happened"
          value={outcome}
          onChange={setOutcome}
          options={outcomes.map((value) => ({ value, label: value }))}
        />
      ) : templates ? (
        <>
          <SelectField
            label="Approved template"
            hint="More than 24 hours since the customer wrote, so WhatsApp allows templates only."
            value={templateKey}
            onChange={setTemplateKey}
            options={templates.map(({ key, label }) => ({ value: key, label }))}
          />
          <p className="rounded-xl bg-soft p-3.5 text-[13px] leading-relaxed">
            {template.body}
          </p>
        </>
      ) : isNote ? (
        text("Private note", 500, "Only staff see this. Never enter a SIN.")
      ) : (
        <>
          {channel === "email" && (
            <Field label="Subject" error={error?.fields.subject}>
              {(control) => (
                <Input
                  {...control}
                  maxLength={90}
                  autoComplete="off"
                  value={draft.subject}
                  onChange={(event) => onDraft({ subject: event.target.value })}
                />
              )}
            </Field>
          )}
          {text(
            `${name} message`,
            channel === "email" ? 1000 : 550,
            `Write ${channel === "whatsapp" ? "a" : "an"} ${name} message…`,
          )}
        </>
      )}
      {error && <ErrorNotice error={error} />}
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {isNote
            ? "Private. Never sent to the customer."
            : isCall
              ? "No phone system is connected. Call first, then log it."
              : "Preview only. Nothing is sent."}
        </p>
        <Button
          type="submit"
          loading={saving}
          disabled={!ready}
          className="shrink-0"
        >
          {isNote ? (
            <NotebookPen data-icon="inline-start" />
          ) : isCall ? (
            <PhoneCall data-icon="inline-start" />
          ) : (
            <Send data-icon="inline-start" />
          )}
          {isNote ? "Save note" : isCall ? "Log outcome" : "Log message"}
        </Button>
      </div>
    </form>
  );
}
