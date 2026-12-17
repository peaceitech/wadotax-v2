"use client";

import { useState } from "react";
import { CircleCheck, Link2, LockKeyhole } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { SelectField } from "@/components/shared/field";
import { SecretLink } from "@/components/shared/secret-link";
import { Loaded, Notice } from "@/components/shared/section";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { Button } from "@/components/ui/button";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { guestLinkDays, guestScopes } from "@/lib/constants";
import { getToday } from "@/lib/dates";
import {
  contactBlockLabels,
  getWorkLabel,
  guestScopeLabels,
  toOptions,
} from "@/lib/labels";
import { documentRequirements, engagements, guestLinks } from "@/services";

// Makes a link with one purpose for one case. Staff hand it over themselves.
export function GuestLinkForm({ engagementId }) {
  const request = useRequest(async (signal) => {
    const [engagement, { items }] = await Promise.all([
      engagements.get({ id: engagementId }, { signal }),
      documentRequirements.list({ engagementId }, { signal }),
    ]);
    const missing = items.filter(({ status }) => status === "missing");
    return { engagement, missing };
  }, engagementId);
  return (
    <Loaded request={request} label="Loading the case">
      {(data) => <Form {...data} />}
    </Loaded>
  );
}

function Form({ engagement, missing }) {
  const { refresh, closePanel } = useStaff();
  const { saving, error, save } = useSave();
  const [scope, setScope] = useState(missing.length ? "upload" : "status");
  const [requirementKey, setKey] = useState(missing[0]?.key);
  const [days, setDays] = useState("7");
  const [link, setLink] = useState(null);
  const upload = scope === "upload";

  async function submit(event) {
    event.preventDefault();
    const made = await save((options) =>
      guestLinks.create(
        {
          engagementId: engagement.id,
          scope,
          requirementKey: upload ? requirementKey : null,
          days: Number(days),
        },
        options,
      ),
    );
    if (!made) return;
    setLink(made);
    refresh();
  }
  const who = (
    <p className="rounded-xl bg-soft p-3.5 text-[13px] font-medium wrap-anywhere">
      {engagement.customer.displayName} · {engagement.customer.reference}
      <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
        {getWorkLabel(engagement)} · {engagement.reference}
      </span>
    </p>
  );
  if (link)
    return (
      <div className="space-y-4">
        {who}
        <SecretLink
          label="Guest link"
          path={`/guest#${link.token}`}
          expiresOn={getToday(new Date(link.expiresAt))}
          onDone={closePanel}
        />
      </div>
    );
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {who}
      <SegmentedControl
        label="What the link is for"
        value={scope}
        onChange={setScope}
        options={toOptions(guestScopes, guestScopeLabels)}
        className="flex [&>button]:flex-1"
      />
      {!upload ? (
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          Shows the progress of this service. No uploads, files, history or
          notes.
        </p>
      ) : missing.length ? (
        <SelectField
          label="Document"
          hint="The link accepts this one document and nothing else."
          value={requirementKey}
          onChange={setKey}
          options={missing.map(({ key, label }) => ({ value: key, label }))}
          error={error?.fields.requirementKey}
        />
      ) : (
        <Notice icon={CircleCheck}>Nothing is missing for this service.</Notice>
      )}
      <SelectField
        label="Valid for"
        value={days}
        onChange={setDays}
        options={guestLinkDays.map((count) => ({
          value: String(count),
          label: count === 1 ? "1 day" : `${count} days`,
        }))}
      />
      {error?.code === "contact_blocked" ? (
        <Notice icon={LockKeyhole} tone="blocked">
          {contactBlockLabels.restricted}
        </Notice>
      ) : (
        error && <ErrorNotice error={error} />
      )}
      <div className="flex justify-end gap-3 border-t pt-4">
        <Button variant="ghost" onClick={closePanel}>
          Cancel
        </Button>
        <Button
          type="submit"
          loading={saving}
          disabled={upload && !requirementKey}
        >
          <Link2 data-icon="inline-start" />
          Create link
        </Button>
      </div>
    </form>
  );
}
