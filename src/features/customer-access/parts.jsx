"use client";

import { useState } from "react";
import { ArrowRight, CloudUpload, FileCheck2, FileText } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { SelectField } from "@/components/shared/field";
import { FormDialog } from "@/components/shared/form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { describePeriod } from "@/features/engagements/period";
import { useSave } from "@/hooks/use-save";
import {
  customerStatusLabels,
  customerStepLabels,
  rejectionLabels,
  sampleFileLabels,
  serviceLabels,
  toOptions,
} from "@/lib/labels";
import { usesPeriod } from "@/lib/workflow/engagements";
import { customerSteps } from "@/lib/workflow/customer-access";
import styles from "./customer-access.module.css";

// "Personal T1 · 2025". A period that staff have yet to confirm is left out.
export const describeService = (item) =>
  [
    serviceLabels[item.service],
    usesPeriod(item.service) && !item.periodStart
      ? null
      : describePeriod(item)[1],
    item.organization,
  ]
    .filter(Boolean)
    .join(" · ");

const tones = {
  needs_information: "warning",
  needs_documents: "warning",
  needs_reply: "warning",
  needs_approval: "warning",
  reviewed: "success",
  completed: "success",
};

// How far one service is, in five steps.
export function ServiceSteps({ progress: { step, status } }) {
  const current = customerSteps.indexOf(step);
  const finished = status === "completed";
  return (
    <ol className={styles.steps}>
      {customerSteps.map((name, index) => (
        <li
          key={name}
          data-state={
            index < current || finished
              ? "past"
              : index === current
                ? "now"
                : "next"
          }
          aria-current={index === current ? "step" : undefined}
        >
          {customerStepLabels[name]}
        </li>
      ))}
    </ol>
  );
}

// One service. `turn` says who has to do something now.
export function ServiceProgress({ item, turn, children }) {
  const { status } = item.progress;
  return (
    <section aria-label={describeService(item)} className={styles.card}>
      <div className={styles.cardTitle}>
        <h2>{describeService(item)}</h2>
        <Badge dot variant={tones[status] ?? "info"}>
          {turn ?? customerStatusLabels[status]}
        </Badge>
      </div>
      {turn && (
        <p className={styles.quiet}>
          Case {item.reference} · {customerStatusLabels[status]}
        </p>
      )}
      <ServiceSteps progress={item.progress} />
      {children}
    </section>
  );
}

// The one thing to do now, or that it is done.
export function ActionCard({ done, label, title, detail, children }) {
  const Icon = done ? FileCheck2 : CloudUpload;
  return (
    <section aria-label={label} className={styles.action}>
      <span aria-hidden="true">
        <Icon />
      </span>
      <div>
        <small>{label}</small>
        <h2>{title}</h2>
        <p>{detail}</p>
      </div>
      {children}
    </section>
  );
}

export const describeReason = ({ replacementReason }) =>
  replacementReason &&
  `We need a new copy: ${rejectionLabels[replacementReason].toLowerCase()}.`;

/*
 * Sends one requested document. `send` receives ({ sample }, options) and is
 * already limited to that document. Nothing is chosen from the device.
 */
export function SendButton({ item, send, onSent, ...button }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        aria-label={`Upload a sample: ${item.label}`}
        {...button}
        onClick={() => setOpen(true)}
      >
        Upload sample
        <ArrowRight data-icon="inline-end" />
      </Button>
      <FormDialog
        open={open}
        size="small"
        title="Send a sample file"
        onClose={() => setOpen(false)}
      >
        {open && (
          <SendForm
            item={item}
            send={send}
            onSent={onSent}
            onClose={() => setOpen(false)}
          />
        )}
      </FormDialog>
    </>
  );
}

// The portal opens this in its own dialog.
export function SendForm({ item, send, onSent, onClose }) {
  const { saving, error, save } = useSave();
  const [sample, setSample] = useState("pdf");
  const [refused, setRefused] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setRefused(false);
    const result = await save((options) => send({ sample }, options));
    if (!result) return;
    if (!result.accepted) return setRefused(true);
    onClose();
    onSent();
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="flex items-center gap-2.5 rounded-xl bg-soft p-3.5 text-[13px] font-medium">
        <FileText aria-hidden="true" className="size-4 shrink-0 text-info" />
        {item.label}
      </p>
      <SelectField
        label="Sample file"
        value={sample}
        onChange={setSample}
        options={toOptions(["pdf", "photo", "unsupported"], sampleFileLabels)}
      />
      <p className="text-xs leading-relaxed text-muted-foreground">
        Demonstration only. No file leaves your device. Our team checks every
        document before we use it.
      </p>
      {refused && (
        <p role="alert" className="text-[13px] font-medium text-destructive">
          This file type is not supported. Send a PDF or a photo.
        </p>
      )}
      {error?.code === "conflict" ? (
        <p role="alert" className="text-[13px] font-medium">
          We already have this document. You do not need to send it again.
        </p>
      ) : (
        error && <ErrorNotice error={error} />
      )}
      <div className="flex justify-end gap-3 border-t pt-4">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          <CloudUpload data-icon="inline-start" />
          Submit sample
        </Button>
      </div>
    </form>
  );
}
