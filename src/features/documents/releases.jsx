"use client";

import { useState } from "react";
import { FileCheck2, LockKeyhole, Plus, ShieldCheck } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { SelectField } from "@/components/shared/field";
import {
  Entry,
  EntryNote,
  Loaded,
  Notice,
  Section,
  SectionAction,
} from "@/components/shared/section";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { folderHref } from "@/features/staff-shell/navigation";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { formatMoment } from "@/lib/dates";
import {
  deliveryMethodLabels,
  getWorkLabel,
  recipientBlockLabels,
  releaseStateLabels,
  toOptions,
} from "@/lib/labels";
import { releases } from "@/services";

const tones = {
  on_hold: "warning",
  approved: "warning",
  released: "info",
  opened: "success",
  delivered: "success",
};
const methodHelp = {
  portal: "Only this copy appears in their portal documents.",
  protected_email: "For a customer without an account. Nothing is sent here.",
  pickup: "Hand it over at the office, after checking who they are.",
};

/*
 * Copies for the customer: of one case, or of all work of one customer.
 * Approving a copy and delivering it are separate facts.
 */
export function Releases({ engagementId, customerId }) {
  const { revision, can, openPanel } = useStaff();
  const request = useRequest(
    (signal) =>
      releases.list(engagementId ? { engagementId } : { customerId }, {
        signal,
      }),
    `${engagementId} ${customerId} ${revision}`,
    { keepPrevious: true },
  );
  return (
    <Section
      title="Released copies"
      count={request.data?.items.length}
      action={
        engagementId &&
        can("documents.release") && (
          <SectionAction
            onClick={() => openPanel({ kind: "release", engagementId })}
          >
            <Plus data-icon="inline-start" />
            Release a copy
          </SectionAction>
        )
      }
    >
      <Loaded request={request} label="Loading released copies">
        {({ items }) =>
          items.length ? (
            <ul>
              {items.map((item) => (
                <Release key={item.id} item={item} inCase={engagementId} />
              ))}
            </ul>
          ) : (
            <EntryNote>
              Nothing released yet. Customers see only the copies that staff
              release.
            </EntryNote>
          )
        }
      </Loaded>
    </Section>
  );
}

function Release({ item, inCase }) {
  const { can, refresh, notify } = useStaff();
  const { saving, error, save } = useSave();
  const { id, version, state, method, files, block } = item;
  const title = files.map(({ label }) => label).join(", ");
  async function run(operation, message) {
    const saved = await save((options) =>
      releases[operation]({ id, version }, options),
    );
    if (!saved) return;
    refresh();
    notify(message);
  }
  const mayDeliver = state === "approved";
  const mayEnd = !["withdrawn", "delivered"].includes(state);
  return (
    <>
      <Entry
        icon={FileCheck2}
        tone={["opened", "delivered"].includes(state) ? "green" : "blue"}
        title={title}
        detail={[
          !inCase && getWorkLabel(item.engagement),
          `${item.recipientName}, ${deliveryMethodLabels[method].toLowerCase()}`,
          `Approved by ${item.approvedByName}, ${formatMoment(item.approvedAt)}`,
          item.openedAt && `Opened ${formatMoment(item.openedAt)}`,
          item.deliveredAt && `Delivered ${formatMoment(item.deliveredAt)}`,
          block && recipientBlockLabels[block],
        ]
          .filter(Boolean)
          .join(" · ")}
        href={inCase ? undefined : folderHref(item.engagement.id)}
        end={
          <Badge variant={tones[state] ?? "secondary"}>
            {releaseStateLabels[state]}
          </Badge>
        }
      />
      {inCase && mayEnd && can("documents.release") && (
        <li className="flex flex-wrap justify-end gap-2 pb-3">
          <Button
            size="sm"
            variant="ghost"
            disabled={saving}
            aria-label={`Withdraw: ${title}`}
            onClick={() => run("withdraw", "Copy withdrawn")}
          >
            Withdraw
          </Button>
          {mayDeliver && (
            <Button
              size="sm"
              variant="outline"
              loading={saving}
              onClick={() =>
                run(
                  "recordDelivery",
                  method === "pickup"
                    ? "Handover recorded"
                    : "Delivery simulated. Nothing was sent.",
                )
              }
            >
              {method === "pickup" ? "Record handover" : "Simulate delivery"}
            </Button>
          )}
        </li>
      )}
      {error && (
        <li className="pb-3">
          <ErrorNotice error={error} />
        </li>
      )}
    </>
  );
}

// Opened in a panel: the files, who receives them and how.
export function ReleaseForm({ engagementId }) {
  const request = useRequest(
    (signal) => releases.list({ engagementId }, { signal }),
    engagementId,
  );
  return (
    <Loaded request={request} label="Loading approved files">
      {(data) => <Form {...data} engagementId={engagementId} />}
    </Loaded>
  );
}

function Form({ engagementId, files, recipients }) {
  const { refresh, notify, closePanel } = useStaff();
  const { saving, error, save } = useSave();
  const [chosen, setChosen] = useState([]);
  const [recipientId, setRecipient] = useState(
    (recipients.find(({ methods }) => methods.length) ?? recipients[0]).id,
  );
  const [wanted, setMethod] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const recipient = recipients.find(({ id }) => id === recipientId);
  const { methods, block } = recipient;
  const method = methods.includes(wanted) ? wanted : methods[0];
  const fields = error?.fields ?? {};
  if (!files.length)
    return (
      <Notice icon={LockKeyhole} tone="blocked">
        This case has no approved files. Verify a document or finish the review
        first.
      </Notice>
    );
  async function submit(event) {
    event.preventDefault();
    const saved = await save((options) =>
      releases.create(
        { engagementId, fileKeys: chosen, recipientId, method, confirmed },
        options,
      ),
    );
    if (!saved) return;
    refresh();
    closePanel();
    notify(
      saved.state === "released"
        ? "Copy released to the portal"
        : "Release approved. Record the delivery next",
    );
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Approved files</legend>
        {files.map(({ key, label, detail }) => (
          <Label
            key={key}
            className="min-h-11 gap-3 border-b py-2 text-[13px] leading-snug font-normal last:border-0"
          >
            <Checkbox
              checked={chosen.includes(key)}
              onCheckedChange={(on) =>
                setChosen(
                  on ? [...chosen, key] : chosen.filter((item) => item !== key),
                )
              }
            />
            <span className="min-w-0 flex-1 wrap-anywhere">{label}</span>
            <span className="text-xs text-muted-foreground">{detail}</span>
          </Label>
        ))}
        {fields.fileKeys && (
          <p role="alert" className="text-xs font-medium text-destructive">
            {fields.fileKeys}
          </p>
        )}
      </fieldset>
      <SelectField
        label="Recipient"
        value={recipientId}
        onChange={(id) => {
          setRecipient(id);
          setConfirmed(false);
        }}
        options={recipients.map(({ id, displayName }) => ({
          value: id,
          label: displayName,
        }))}
        error={recipientBlockLabels[fields.recipientId] ?? fields.recipientId}
      />
      {block ? (
        <Notice icon={LockKeyhole} tone="blocked">
          {recipientBlockLabels[block]}
        </Notice>
      ) : method ? (
        <div className="space-y-2">
          <SegmentedControl
            label="Delivery"
            value={method}
            onChange={setMethod}
            options={toOptions(methods, deliveryMethodLabels)}
            className="flex flex-wrap [&>button]:flex-1"
          />
          <p className="text-xs text-muted-foreground">{methodHelp[method]}</p>
        </div>
      ) : (
        <Notice icon={LockKeyhole} tone="blocked">
          A company without an account receives copies through a verified
          member.
        </Notice>
      )}
      <Label className="min-h-11 items-start gap-3 py-1.5 text-[13px] leading-relaxed font-normal">
        <Checkbox
          checked={confirmed}
          onCheckedChange={setConfirmed}
          className="mt-0.5"
        />
        <span>
          I checked the files and that {recipient.displayName} may receive them.
        </span>
      </Label>
      {error && !fields.fileKeys && !fields.recipientId && (
        <ErrorNotice error={error} />
      )}
      <div className="flex justify-end gap-3 border-t pt-4">
        <Button variant="ghost" onClick={closePanel}>
          Cancel
        </Button>
        <Button
          type="submit"
          loading={saving}
          disabled={!chosen.length || !method || !confirmed}
        >
          <ShieldCheck data-icon="inline-start" />
          Approve release
        </Button>
      </div>
    </form>
  );
}
