"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, CloudUpload, Eye, Info } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { Loaded, Notice } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { documentSources, paperLocations, sampleFiles } from "@/lib/constants";
import {
  documentSourceLabels,
  documentStatusLabels,
  sampleFileLabels,
} from "@/lib/labels";
import { documents, engagements } from "@/services";
import { CasePicker } from "./case-picker";
import { describeCase, sourceIcons } from "./parts";
import { RequirementSelect, useRequirements } from "./requirement-select";
import styles from "./documents.module.css";

/*
 * Records a paper copy, or simulates an arrival from another source. With
 * `engagementId` the case is already chosen, and with `requirementKey` the
 * item on its checklist.
 */
export function ReceiveForm({ engagementId, requirementKey, source }) {
  const request = useRequest(
    async (signal) => ({
      engagement: engagementId
        ? await engagements.get({ id: engagementId }, { signal })
        : null,
    }),
    engagementId ?? "none",
  );
  return (
    <Loaded request={request} label="Loading the case">
      {({ engagement }) => (
        <Receive
          initialCase={engagement}
          requirementKey={requirementKey}
          source={source}
        />
      )}
    </Loaded>
  );
}

function Receive({ initialCase, requirementKey = null, source = "paper" }) {
  const { refresh, notify, closePanel } = useStaff();
  const { saving, error, save } = useSave();
  const [engagement, setEngagement] = useState(initialCase);
  const [form, setForm] = useState({
    source,
    requirementKey,
    pages: "1",
    location: paperLocations[0],
    sample: "pdf",
    unknown: false,
  });
  const [asCustomer, setAsCustomer] = useState(false);
  const set = (changes) => setForm((current) => ({ ...current, ...changes }));

  const requirements = useRequirements(engagement?.id);
  const items = requirements.data;
  // The first missing item, unless staff chose another.
  const key =
    form.requirementKey ??
    items?.find(({ status }) => status === "missing")?.key ??
    null;
  const item = items?.find((entry) => entry.key === key);

  const paper = form.source === "paper";
  const upload = ["portal", "guest"].includes(form.source);
  const mayDefer = !paper && !upload;
  const unmatched = mayDefer && !engagement && form.unknown;
  const noPortal =
    form.source === "portal" &&
    Boolean(engagement) &&
    engagement.customer.accessMode !== "registered";
  const hasFile = Boolean(item?.documents.length);
  const samples = sampleFiles.filter(
    (code) => code !== "duplicate" || (hasFile && !upload),
  );
  const sample = samples.includes(form.sample) ? form.sample : "pdf";
  const ready = unmatched || (engagement && item && !noPortal);
  const fields = error?.fields ?? {};

  async function submit(event) {
    event.preventDefault();
    const saved = await save((options) =>
      documents.receive(
        {
          source: form.source,
          engagementId: unmatched ? null : engagement.id,
          requirementKey: unmatched ? null : key,
          ...(paper
            ? { pages: Number(form.pages), location: form.location }
            : { sample }),
        },
        options,
      ),
    );
    if (!saved) return;
    refresh();
    closePanel();
    notify(`${documentStatusLabels[saved.status]} · ${saved.fileName}`);
  }

  const problem = error && !Object.keys(fields).length && (
    <ErrorNotice error={error} />
  );

  if (asCustomer)
    return (
      <form onSubmit={submit} className="space-y-4">
        <div className="rounded-xl bg-soft p-3.5 text-[13px]">
          <p className="font-medium">{engagement.customer.displayName}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {describeCase(engagement)}
          </p>
        </div>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          {form.source === "guest"
            ? "This link accepts only the requested document. No account is needed."
            : "Add the requested document to your case. Our team will check it."}
        </p>
        <div className="rounded-xl border border-dashed bg-soft px-4 py-8 text-center">
          <CloudUpload
            aria-hidden="true"
            className="mx-auto size-8 text-info"
          />
          <p className="mt-3 font-semibold">{item.label}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Sample · {sampleFileLabels[sample]}
          </p>
        </div>
        <p className="text-xs text-muted-foreground">
          Demonstration only. No file is collected.
        </p>
        {problem}
        <div className="flex justify-end gap-3 border-t pt-4">
          <Button variant="ghost" onClick={() => setAsCustomer(false)}>
            <ArrowLeft data-icon="inline-start" />
            Back
          </Button>
          <Button type="submit" loading={saving}>
            Simulate upload
            <ArrowRight data-icon="inline-end" />
          </Button>
        </div>
      </form>
    );

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">How did it arrive?</legend>
        <div className={styles.sources}>
          {documentSources.map((code) => {
            const Icon = sourceIcons[code];
            return (
              <label key={code}>
                <input
                  type="radio"
                  name="source"
                  value={code}
                  checked={form.source === code}
                  onChange={() => set({ source: code, sample: "pdf" })}
                />
                <Icon aria-hidden="true" />
                {documentSourceLabels[code]}
              </label>
            );
          })}
        </div>
      </fieldset>

      {mayDefer && !engagement && (
        <Label className="min-h-11 leading-snug font-normal">
          <Checkbox
            checked={form.unknown}
            onCheckedChange={(unknown) => set({ unknown })}
          />
          Not sure who sent it. Match it later.
        </Label>
      )}
      {!unmatched && (
        <CasePicker
          value={engagement}
          error={fields.engagementId}
          onChange={(next) => {
            setEngagement(next);
            set({ requirementKey: null });
          }}
        />
      )}
      {engagement &&
        (items && !items.length ? (
          <Notice icon={Info} tone="blocked">
            This case has no checklist yet. Start its intake first.
          </Notice>
        ) : (
          <RequirementSelect
            items={items}
            value={key}
            error={fields.requirementKey}
            onChange={(next) => set({ requirementKey: next })}
          />
        ))}
      {requirements.error && (
        <ErrorNotice error={requirements.error} onRetry={requirements.reload} />
      )}
      {paper ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Pages" error={fields.pages}>
            {(control) => (
              <Input
                {...control}
                type="number"
                inputMode="numeric"
                min={1}
                max={200}
                value={form.pages}
                onChange={(event) => set({ pages: event.target.value })}
              />
            )}
          </Field>
          <SelectField
            label="Kept in"
            value={form.location}
            onChange={(location) => set({ location })}
            options={paperLocations.map((value) => ({ value, label: value }))}
          />
        </div>
      ) : (
        <SelectField
          label="Sample file"
          value={sample}
          error={fields.sample ?? fields.source}
          onChange={(next) => set({ sample: next })}
          options={samples.map((value) => ({
            value,
            label: sampleFileLabels[value],
          }))}
        />
      )}

      {hasFile && (
        <Notice icon={Info}>
          This item already has a file. The new one is checked separately.
        </Notice>
      )}
      <Notice icon={Info} tone={noPortal ? "blocked" : "info"}>
        {noPortal
          ? "This customer has no portal account. Choose Guest link."
          : paper
            ? "The paper waits for a scan. Receiving it does not verify it."
            : sample === "unsupported"
              ? "This file goes on hold. It cannot be opened or approved."
              : upload
                ? "Simulates one customer upload. No file is collected."
                : "A sender's number or address does not prove who they are."}
      </Notice>
      {upload && ready && (
        <Button
          variant="ghost"
          className="w-full justify-start text-info"
          onClick={() => setAsCustomer(true)}
        >
          <Eye data-icon="inline-start" />
          Preview what the customer sees
        </Button>
      )}
      {problem}
      <div className="flex justify-end gap-3 border-t pt-4">
        <Button variant="ghost" onClick={closePanel}>
          Cancel
        </Button>
        <Button type="submit" loading={saving} disabled={!ready}>
          {paper
            ? "Record receipt"
            : upload
              ? "Simulate upload"
              : "Simulate arrival"}
          <ArrowRight data-icon="inline-end" />
        </Button>
      </div>
    </form>
  );
}
