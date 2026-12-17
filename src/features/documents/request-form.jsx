"use client";

import { useState } from "react";
import { CircleCheck, LockKeyhole, Send } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { Loaded, Notice } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { contactBlockLabels, contactChannelLabels } from "@/lib/labels";
import { getContactBlock, getRequestChannels } from "@/lib/workflow/contact";
import { customers, documentRequirements, engagements } from "@/services";
import { CasePicker } from "./case-picker";

/*
 * Asks one customer for the missing documents of one case. Nothing is sent.
 * `keys` are ticked in advance. Without them, everything missing is.
 */
export function RequestForm({ customer, engagementId, keys, onDone }) {
  const { revision } = useStaff();
  const request = useRequest(
    (signal) => documentRequirements.list({ engagementId }, { signal }),
    `${engagementId} ${revision}`,
  );
  return (
    <Loaded request={request} label="Loading documents">
      {({ items }) => (
        <MissingFiles
          key={engagementId}
          customer={customer}
          engagementId={engagementId}
          keys={keys}
          missing={items.filter(({ status }) => status === "missing")}
          onDone={onDone}
        />
      )}
    </Loaded>
  );
}

function MissingFiles({ customer, engagementId, keys, missing, onDone }) {
  const { refresh, notify } = useStaff();
  const { saving, error, save } = useSave();
  const [chosen, setChosen] = useState(() =>
    missing.map(({ key }) => key).filter((key) => !keys || keys.includes(key)),
  );
  const [message, setMessage] = useState("");
  const allowed = getRequestChannels(customer);
  const [channel, setChannel] = useState(
    allowed.includes(customer.preferredChannel)
      ? customer.preferredChannel
      : allowed[0],
  );

  async function submit(event) {
    event.preventDefault();
    const saved = await save((options) =>
      documentRequirements.request(
        { engagementId, keys: chosen, message, channel },
        options,
      ),
    );
    if (!saved) return;
    refresh();
    onDone();
    notify("Request logged in the demo. No link was sent.");
  }

  if (!channel)
    return (
      <Notice icon={LockKeyhole} tone="blocked">
        {contactBlockLabels[getContactBlock(customer, "email")]}
      </Notice>
    );
  if (!missing.length)
    return (
      <Notice icon={CircleCheck}>Nothing is missing for this service.</Notice>
    );
  const names = missing
    .filter(({ key }) => chosen.includes(key))
    .map(({ label }) => label);
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Documents needed</legend>
        {missing.map(({ key, label }) => (
          <Label key={key} className="min-h-11 leading-snug font-normal">
            <Checkbox
              checked={chosen.includes(key)}
              onCheckedChange={(checked) =>
                setChosen(
                  checked
                    ? [...chosen, key]
                    : chosen.filter((item) => item !== key),
                )
              }
            />
            {label}
          </Label>
        ))}
      </fieldset>
      <SelectField
        label="Send by"
        hint="Verified, and the customer allows it."
        value={channel}
        onChange={setChannel}
        error={error?.fields.channel}
        options={allowed.map((value) => ({
          value,
          label: contactChannelLabels[value],
        }))}
      />
      <Field label="Message (optional)" error={error?.fields.message}>
        {(control) => (
          <Textarea
            {...control}
            maxLength={500}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
        )}
      </Field>
      <div className="rounded-xl bg-soft p-3.5 text-[13px] leading-relaxed">
        <p className="font-medium">Message preview</p>
        <p className="mt-1 wrap-anywhere text-muted-foreground">
          Hello {customer.displayName}, please send us:{" "}
          {names.join(", ") || "the documents you choose above"}. Use your
          secure link, or bring them to our office.
          {message.trim() && ` ${message.trim()}`}
        </p>
      </div>
      <p className="text-xs text-muted-foreground">
        Demonstration only. The request is logged. No link is created or sent.
      </p>
      {error && <ErrorNotice error={error} />}
      <div className="flex justify-end gap-3 border-t pt-4">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={saving} disabled={!chosen.length}>
          <Send data-icon="inline-start" />
          Log request
        </Button>
      </div>
    </form>
  );
}

// The same form from a list of documents, where staff choose the case.
export function RequestPanel({ engagementId = null, keys }) {
  const { closePanel } = useStaff();
  const [chosen, setChosen] = useState(engagementId);
  const request = useRequest(async (signal) => {
    if (!chosen) return {};
    const engagement = await engagements.get({ id: chosen }, { signal });
    const customer = await customers.get(
      { id: engagement.customer.id },
      { signal },
    );
    return { engagement, customer };
  }, chosen ?? "none");
  if (!chosen)
    return <CasePicker value={null} onChange={({ id }) => setChosen(id)} />;
  return (
    <Loaded request={request} label="Loading the case">
      {({ engagement, customer }) => (
        <div className="space-y-4">
          <CasePicker value={engagement} onChange={() => setChosen(null)} />
          <RequestForm
            key={chosen}
            customer={customer}
            engagementId={chosen}
            keys={chosen === engagementId ? keys : undefined}
            onDone={closePanel}
          />
        </div>
      )}
    </Loaded>
  );
}
