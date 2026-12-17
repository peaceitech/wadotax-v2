"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarRange,
  Check,
  CircleAlert,
  Clock3,
  Eye,
  FileCheck2,
  FileText,
  Layers,
  Lightbulb,
  ListChecks,
  Paperclip,
  RotateCcw,
  TriangleAlert,
  UserRoundCheck,
} from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { FormDialog } from "@/components/shared/form-dialog";
import { Details, Notice } from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FileStatus } from "@/features/documents/parts";
import { documentHref, folderHref } from "@/features/staff-shell/navigation";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useSave } from "@/hooks/use-save";
import { correctionReasons, followUpReasons } from "@/lib/constants";
import { addDays, formatMoment, getToday } from "@/lib/dates";
import {
  checkDecisionLabels,
  checkReasonLabels,
  requirementStatusLabels,
  toOptions,
} from "@/lib/labels";
import { isConfirmed, isFlagged } from "@/lib/workflow/preparation";
import { preparations } from "@/services";
import styles from "./preparation.module.css";

const icons = {
  identity: UserRoundCheck,
  company: Building2,
  period: CalendarRange,
  documents: ListChecks,
  summary: FileCheck2,
};
const decisions = [
  ["correction", "Needs correction", TriangleAlert],
  ["follow_up", "Follow up", Clock3],
  ["confirmed", "Confirm", Check],
];
const twoDigits = (number) => String(number).padStart(2, "0");

/*
 * The checks as cards: a question in front, its evidence behind. Turning a
 * card only shows the evidence. A decision is always a step of its own.
 */
export function CheckDeck({
  preparation,
  engagement,
  staff,
  selected,
  onSelect,
}) {
  const { refresh, notify, can } = useStaff();
  const { saving, error, save } = useSave();
  // The check whose evidence is open. Going to another one closes it.
  const [opened, setOpened] = useState(null);
  const [hint, setHint] = useState(false);
  // The decision that still needs its details.
  const [pending, setPending] = useState(null);
  // The version of the last save. Until it is on screen, a quick second
  // decision would be refused as outdated.
  const [savedVersion, setSavedVersion] = useState(0);
  const { checks, version, state } = preparation;
  const busy = saving || version < savedVersion;
  const index = checks.indexOf(selected);
  const flipped = opened === selected.key;
  const mayDecide =
    state === "preparing" &&
    engagement.stage === "in_progress" &&
    can("cases.prepare");
  const blocked = selected.blockers.length > 0;
  const isOff = (decision) =>
    !flipped ||
    busy ||
    (decision === "confirmed" && (blocked || isConfirmed(selected)));

  function go(step) {
    setOpened(null);
    onSelect(checks[(index + step + checks.length) % checks.length].key);
  }
  const flip = () => setOpened(flipped ? null : selected.key);

  async function decide(values) {
    const result = await save((options) =>
      preparations.decide(
        {
          engagementId: engagement.id,
          version,
          checkKey: selected.key,
          stamp: selected.evidence.stamp,
          ...values,
        },
        options,
      ),
    );
    if (!result) return;
    setSavedVersion(result.version);
    setPending(null);
    setOpened(null);
    refresh();
    notify(`${selected.label}: ${checkDecisionLabels[values.decision]}`);
    // On to the next check without a decision, starting after this one.
    const rest = [...checks.slice(index + 1), ...checks.slice(0, index)];
    const next = rest.find((item) => !isConfirmed(item) && !isFlagged(item));
    onSelect((next ?? selected).key);
  }
  function choose(decision) {
    if (isOff(decision)) return;
    // Only a flag needs to be explained before it is confirmed.
    if (decision === "confirmed" && !isFlagged(selected)) decide({ decision });
    else setPending(decision);
  }
  async function attach() {
    const result = await save((options) =>
      preparations.attachWorkingFile(
        { engagementId: engagement.id, version },
        options,
      ),
    );
    if (!result) return;
    setSavedVersion(result.version);
    onSelect(selected.key);
    refresh();
    notify("Sample working file attached");
  }

  function onKeyDown(event) {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.repeat ||
      // A dialog is a child in React, but not on the page.
      !event.currentTarget.contains(event.target)
    )
      return;
    const { key } = event;
    if (key === "ArrowRight") go(1);
    else if (key === "ArrowLeft") go(-1);
    else if (mayDecide && ["1", "2", "3"].includes(key))
      choose(decisions[key - 1][0]);
    // On a button or link, Space already means that button or link.
    else if (key === " " && event.target === event.currentTarget) flip();
    else return;
    event.preventDefault();
  }

  const Icon = icons[selected.key] ?? FileText;
  const count = `${twoDigits(index + 1)} / ${twoDigits(checks.length)}`;
  const needsFile =
    mayDecide &&
    selected.key === "summary" &&
    preparation.workingFile?.revision !== preparation.revision;
  return (
    <section
      aria-labelledby="checks"
      aria-describedby="checks-keys"
      tabIndex={0}
      onKeyDown={onKeyDown}
      className={styles.deck}
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <Layers aria-hidden="true" className="size-[18px]" />
        <h2 id="checks" className="text-base font-semibold tracking-tight">
          Preparation checks
        </h2>
        <p className="ml-auto text-xs text-muted-foreground">
          {checks.filter(isConfirmed).length} of {checks.length} confirmed
        </p>
      </div>
      <div className={styles.segments} aria-hidden="true">
        {checks.map((check) => (
          <i
            key={check.key}
            data-state={check.decision}
            data-current={check === selected || undefined}
          />
        ))}
      </div>

      <div className={styles.stack}>
        <div
          key={selected.key}
          className={styles.card}
          data-flipped={flipped || undefined}
        >
          <div className={styles.face} inert={flipped}>
            <em>{count}</em>
            <span className={styles.symbol}>
              <Icon aria-hidden="true" />
            </span>
            <p className={styles.eyebrow}>{selected.label}</p>
            <h3>{selected.question}</h3>
            <Button onClick={flip}>
              <Eye data-icon="inline-start" />
              View evidence
            </Button>
          </div>
          <div className={styles.face} inert={!flipped}>
            <em>{count}</em>
            <p className={styles.eyebrow}>Evidence</p>
            <h4>{selected.question}</h4>
            <p className={styles.answer}>{selected.evidence.text}</p>
            <p className={styles.source}>
              <FileText aria-hidden="true" />
              {selected.evidence.source}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-7 flex flex-wrap items-center gap-2">
        <Button
          size="icon"
          variant="outline"
          aria-label="Previous check"
          onClick={() => go(-1)}
        >
          <ArrowLeft />
        </Button>
        <Button
          size="icon"
          variant="outline"
          aria-label="Next check"
          onClick={() => go(1)}
        >
          <ArrowRight />
        </Button>
        <Button variant="ghost" className="px-3" onClick={flip}>
          <RotateCcw data-icon="inline-start" />
          {flipped ? "Question" : "Flip card"}
        </Button>
        <Button
          variant="ghost"
          className="px-3"
          aria-expanded={hint}
          onClick={() => setHint(!hint)}
        >
          <Lightbulb data-icon="inline-start" />
          Hint
        </Button>
        <p
          id="checks-keys"
          className="ml-auto text-[11px] text-muted-foreground max-[810px]:sr-only"
        >
          ← → Navigate · Space Flip
          {mayDecide && " · 1 2 3 Decide"}
        </p>
      </div>
      {hint && (
        <Notice icon={Lightbulb} className="mt-3.5">
          {selected.hint}
        </Notice>
      )}
      {flipped && (
        <Evidence check={selected} engagementId={engagement.id}>
          {needsFile && (
            <Button
              variant="outline"
              className="mt-3"
              loading={busy}
              onClick={attach}
            >
              <Paperclip data-icon="inline-start" />
              Attach sample working file
            </Button>
          )}
        </Evidence>
      )}
      <Standing check={selected} />
      {error && !pending && (
        <ErrorNotice
          error={error}
          className="mt-4"
          onRetry={
            ["stale_record", "conflict"].includes(error.code) ? refresh : null
          }
        />
      )}
      {mayDecide && (
        <>
          <div className={styles.decisions}>
            {decisions.map(([decision, label, DecisionIcon], position) => (
              <button
                key={decision}
                type="button"
                data-tone={decision}
                disabled={isOff(decision)}
                onClick={() => choose(decision)}
              >
                <DecisionIcon aria-hidden="true" />
                {label}
                <kbd aria-hidden="true">{position + 1}</kbd>
              </button>
            ))}
          </div>
          <p
            role="status"
            className="mt-3 text-center text-xs text-muted-foreground"
          >
            {!flipped
              ? "Open the evidence to record a decision."
              : blocked
                ? "Settle what is open before confirming."
                : isConfirmed(selected)
                  ? "Confirmed. Flag it if something is wrong."
                  : "Your decision is recorded with this evidence."}
          </p>
        </>
      )}
      {pending && (
        <FormDialog
          open
          title={
            pending === "confirmed"
              ? "Resolve and confirm"
              : `${checkDecisionLabels[pending]}: ${selected.label}`
          }
          onClose={() => setPending(null)}
        >
          {pending === "confirmed" ? (
            <Resolve
              check={selected}
              error={error}
              saving={saving}
              onSave={decide}
            />
          ) : (
            <FlagForm
              key={pending}
              decision={pending}
              engagement={engagement}
              staff={staff}
              error={error}
              saving={saving}
              onSave={decide}
            />
          )}
        </FormDialog>
      )}
    </section>
  );
}

// What the decision is based on. Files open in the document workspace.
function Evidence({ check, engagementId, children }) {
  const { can } = useStaff();
  const { facts, documents } = check.evidence;
  return (
    <div className={styles.evidence}>
      {check.blockers.length > 0 && (
        <div className="mb-3 rounded-lg bg-warning-surface p-3 text-xs leading-relaxed text-warning">
          <p className="flex items-center gap-2 font-semibold">
            <CircleAlert aria-hidden="true" className="size-4" />
            Still open
          </p>
          <ul className="mt-1 list-disc pl-6">
            {check.blockers.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </div>
      )}
      {facts.length > 0 && <Details className="divide-y" items={facts} />}
      {documents.length > 0 && (
        <ul aria-label="Supporting documents" className="border-t">
          {documents.map(({ key, label, status, files }) => (
            <li key={key} className="border-b py-2.5 text-[13px] last:border-0">
              <p className="flex flex-wrap items-center justify-between gap-2 font-medium">
                {label}
                {!files.length && (
                  <Badge
                    variant={status === "missing" ? "warning" : "secondary"}
                  >
                    {requirementStatusLabels[status]}
                  </Badge>
                )}
              </p>
              {files.map((file) => (
                <p
                  key={file.id}
                  className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  {can("documents.review") ? (
                    <Link
                      href={documentHref(file.id)}
                      className="wrap-anywhere text-info underline-offset-4 hover:underline"
                    >
                      {file.fileName}
                    </Link>
                  ) : (
                    <span className="wrap-anywhere">{file.fileName}</span>
                  )}
                  <FileStatus status={file.status} />
                </p>
              ))}
            </li>
          ))}
        </ul>
      )}
      {children}
      {documents.length > 0 && (
        <Link
          href={folderHref(engagementId)}
          className="mt-1 inline-block py-2 text-xs font-medium text-info underline-offset-4 hover:underline"
        >
          Open the case folder
        </Link>
      )}
    </div>
  );
}

// The latest decision of a check.
function Standing({ check }) {
  const { decision, reason, note, decidedBy, at } = check;
  if (!decision) return null;
  return (
    <Notice
      icon={isConfirmed(check) ? Check : CircleAlert}
      tone={isConfirmed(check) ? "info" : "blocked"}
      className="mt-3.5"
    >
      <b className="font-semibold">
        {checkDecisionLabels[decision]}
        {reason && ` · ${checkReasonLabels[reason]}`}
      </b>
      {note && <span className="block">{note}</span>}
      <span className="block">
        {decision === "changed"
          ? "The evidence is different from what was confirmed. Check it again."
          : `${decidedBy} · ${formatMoment(at)}`}
      </span>
    </Notice>
  );
}

function FlagForm({ decision, engagement, staff, error, saving, onSave }) {
  const { user } = useStaff();
  const [values, setValues] = useState({
    reason: null,
    note: "",
    assignedTo:
      staff.find(
        (person) => person.active && person.id === engagement.assignedTo,
      )?.id ??
      user.data?.id ??
      null,
    dueOn: addDays(getToday(), 1),
  });
  const change = (name) => (value) => setValues({ ...values, [name]: value });
  const fields = error?.fields ?? {};
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ decision, ...values });
      }}
    >
      <SelectField
        label="Reason"
        placeholder="Choose a reason"
        value={values.reason}
        onChange={change("reason")}
        error={fields.reason}
        options={toOptions(
          decision === "correction" ? correctionReasons : followUpReasons,
          checkReasonLabels,
        )}
      />
      <div className="grid gap-4 min-[571px]:grid-cols-2">
        <SelectField
          label="Who resolves it"
          placeholder="Choose a person"
          value={values.assignedTo}
          onChange={change("assignedTo")}
          error={fields.assignedTo}
          options={staff
            .filter((person) => person.active)
            .map(({ id, displayName }) => ({
              value: id,
              label: displayName,
            }))}
        />
        <Field label="Due date" error={fields.dueOn}>
          {(control) => (
            <Input
              {...control}
              type="date"
              min={getToday()}
              value={values.dueOn}
              onChange={(event) => change("dueOn")(event.target.value)}
            />
          )}
        </Field>
      </div>
      <Field label="Note (optional)" error={fields.note}>
        {(control) => (
          <Textarea
            {...control}
            maxLength={300}
            value={values.note}
            onChange={(event) => change("note")(event.target.value)}
          />
        )}
      </Field>
      {error && <ErrorNotice error={error} />}
      <div className="flex justify-end border-t pt-4">
        <Button type="submit" loading={saving} disabled={!values.reason}>
          Save and add a task
        </Button>
      </div>
    </form>
  );
}

// A flag ends with what was done about it, not with another click.
function Resolve({ check, error, saving, onSave }) {
  const [resolution, setResolution] = useState("");
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ decision: "confirmed", resolution });
      }}
    >
      <Notice icon={CircleAlert}>
        {checkReasonLabels[check.reason]}
        {check.note && `: ${check.note}`}
      </Notice>
      <Field
        label="How was it resolved?"
        hint="Kept in the activity. The task is completed too."
        error={error?.fields.resolution}
      >
        {(control) => (
          <Textarea
            {...control}
            maxLength={300}
            value={resolution}
            onChange={(event) => setResolution(event.target.value)}
          />
        )}
      </Field>
      {error && <ErrorNotice error={error} />}
      <div className="flex justify-end border-t pt-4">
        <Button type="submit" loading={saving} disabled={!resolution.trim()}>
          <Check data-icon="inline-start" />
          Confirm check
        </Button>
      </div>
    </form>
  );
}
