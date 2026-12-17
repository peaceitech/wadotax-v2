"use client";

import { useState } from "react";
import { Check, CircleCheck, LockKeyhole } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { FormDialog } from "@/components/shared/form-dialog";
import { Identity } from "@/components/shared/identity";
import { Notice } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RequestForm } from "@/features/documents/request-form";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useSave } from "@/hooks/use-save";
import {
  contactBlockLabels,
  contactChannelLabels,
  getWorkLabel,
} from "@/lib/labels";
import { getContactBlock, getRequestChannels } from "@/lib/workflow/contact";
import { communications } from "@/services";
import { RelatedWork, useRelatedWork } from "./related-work";

const dialogs = {
  phone: { title: "Call", size: "small", channel: "phone", Content: CallForm },
  email: {
    title: "Email",
    size: "large",
    channel: "email",
    Content: EmailForm,
  },
  file_request: {
    title: "File request",
    // The form offers every channel that the customer allows.
    channel: null,
    Content: FileRequestForm,
  },
};

// Centred forms for a call, an email or a request for files.
export function ContactDialog({ customer, openWork, surface, close }) {
  const open = Boolean(dialogs[surface?.name]);
  // The last form stays in place while it closes.
  const [shown, setShown] = useState(null);
  if (open && surface !== shown) setShown(surface);
  if (!shown) return null;

  const { title, size, channel, Content } = dialogs[shown.name];
  const block = channel
    ? getContactBlock(customer, channel)
    : !getRequestChannels(customer).length &&
      getContactBlock(customer, "email");
  const address =
    channel && (channel === "phone" ? customer.phone : customer.email);
  return (
    <FormDialog open={open} title={title} size={size} onClose={close}>
      <div className="space-y-4">
        <div className="rounded-xl bg-soft p-3.5">
          <Identity
            name={customer.displayName}
            reference={
              <>
                {customer.reference} · Prefers{" "}
                {contactChannelLabels[customer.preferredChannel] ?? "Call"}
                <span className="block wrap-anywhere text-foreground">
                  {address}
                </span>
              </>
            }
          />
        </div>
        {block ? (
          <Nothing tone="blocked" onDone={close}>
            {contactBlockLabels[block]}
          </Nothing>
        ) : (
          <Content customer={customer} openWork={openWork} onDone={close} />
        )}
      </div>
    </FormDialog>
  );
}

// Why there is no form to fill in, and the way back.
const Nothing = ({ tone, onDone, children }) => (
  <>
    <Notice icon={tone === "blocked" ? LockKeyhole : CircleCheck} tone={tone}>
      {children}
    </Notice>
    <Button variant="outline" className="w-full" onClick={onDone}>
      Back to customer
    </Button>
  </>
);

function Footer({ saving, disabled, onCancel, children }) {
  return (
    <div className="flex justify-end gap-3 border-t pt-4">
      <Button variant="ghost" onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" loading={saving} disabled={disabled}>
        <Check data-icon="inline-start" />
        {children}
      </Button>
    </div>
  );
}

// Logs a call or an email, then closes the form.
function useCommunication({ customer, openWork, onDone }) {
  const { refresh, notify } = useStaff();
  const { saving, error, save } = useSave();
  const related = useRelatedWork(openWork);
  async function log(values, message) {
    const { engagementId } = related;
    const saved = await save((options) =>
      communications.create(
        { customerId: customer.id, engagementId, ...values },
        options,
      ),
    );
    if (!saved) return;
    refresh();
    onDone();
    notify(message);
  }
  return { saving, error, related, log };
}

function CallForm(props) {
  const { saving, error, related, log } = useCommunication(props);
  const [outcome, setOutcome] = useState("");
  function submit(event) {
    event.preventDefault();
    log(
      { channel: "phone", body: outcome },
      "Call logged in the demo. No call was placed.",
    );
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <RelatedWork {...related} />
      <Field label="Call outcome" error={error?.fields.body}>
        {(control) => (
          <Input
            {...control}
            maxLength={180}
            autoComplete="off"
            placeholder="e.g. Arranged a callback"
            value={outcome}
            onChange={(event) => setOutcome(event.target.value)}
          />
        )}
      </Field>
      <p className="text-xs text-muted-foreground">
        Demonstration only. The outcome is logged and no call is placed.
      </p>
      {error && <ErrorNotice error={error} />}
      <Footer
        saving={saving}
        disabled={!outcome.trim()}
        onCancel={props.onDone}
      >
        Log call
      </Footer>
    </form>
  );
}

function EmailForm(props) {
  const { saving, error, related, log } = useCommunication(props);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  function submit(event) {
    event.preventDefault();
    log(
      { channel: "email", subject, body },
      "Email logged in the demo. Nothing was sent.",
    );
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Notice icon={CircleCheck}>
        Demonstration only. The email is logged and not sent.
      </Notice>
      <RelatedWork {...related} />
      <Field label="Subject" error={error?.fields.subject}>
        {(control) => (
          <Input
            {...control}
            maxLength={90}
            autoComplete="off"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
          />
        )}
      </Field>
      <Field label="Message" error={error?.fields.body}>
        {(control) => (
          <Textarea
            {...control}
            className="min-h-28"
            maxLength={1000}
            placeholder="Fictional details only"
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
        )}
      </Field>
      {error && <ErrorNotice error={error} />}
      <Footer
        saving={saving}
        disabled={!subject.trim() || !body.trim()}
        onCancel={props.onDone}
      >
        Log email
      </Footer>
    </form>
  );
}

function FileRequestForm({ customer, openWork, onDone }) {
  const [chosen, setChosen] = useState(openWork[0]?.id);
  if (!chosen)
    return (
      <Nothing onDone={onDone}>
        There is no open work to request files for. Start a service first.
      </Nothing>
    );
  return (
    <>
      <SelectField
        label="Service"
        value={chosen}
        onChange={setChosen}
        options={openWork.map((item) => ({
          value: item.id,
          label: `${getWorkLabel(item)} · ${item.reference}`,
        }))}
      />
      <RequestForm
        key={chosen}
        customer={customer}
        engagementId={chosen}
        onDone={onDone}
      />
    </>
  );
}
