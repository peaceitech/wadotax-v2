"use client";

import { CalendarPlus, Check } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Button } from "@/components/ui/button";
import { useStaff } from "@/features/staff-shell/staff-context";
import { getDuePhrase } from "@/features/work-queue/due-date";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { getWorkLabel } from "@/lib/labels";
import { followUps } from "@/services";

// Open reminders for a customer, or for one engagement. Nothing when there
// are none.
export function FollowUps({ customerId, engagementId }) {
  const { revision } = useStaff();
  const { data, error, reload } = useRequest(
    (signal) => followUps.list({ customerId, engagementId }, { signal }),
    `${customerId} ${engagementId} ${revision}`,
    { keepPrevious: true },
  );
  if (error) return <ErrorNotice error={error} onRetry={reload} />;
  if (!data?.items.length) return null;
  return (
    <ul aria-label="Open follow-ups" className="space-y-2">
      {data.items.map((item) => (
        <FollowUp key={item.id} item={item} />
      ))}
    </ul>
  );
}

function FollowUp({ item }) {
  const { refresh, notify, can } = useStaff();
  // Checking an intake answer, or a flag of the review, is a decision about
  // the case.
  const mayComplete =
    can("follow_ups.manage") &&
    (!(item.questionKey || item.checkKey) || can("engagements.update"));
  const { saving, error, save } = useSave();
  async function complete() {
    const { id, version } = item;
    const saved = await save((options) =>
      followUps.complete({ id, version }, options),
    );
    if (!saved) return;
    refresh();
    notify("Follow-up completed");
  }
  return (
    <li className="rounded-[15px] border bg-card p-3.5 text-[13px]">
      <div className="flex items-center gap-3">
        <CalendarPlus
          aria-hidden="true"
          className="size-5 shrink-0 text-info"
        />
        <div className="min-w-0 flex-1 font-medium wrap-anywhere">
          {item.task}
          <p className="mt-0.5 text-xs font-normal text-muted-foreground">
            {[
              getDuePhrase(item.dueOn),
              item.ownerName,
              item.engagement && getWorkLabel(item.engagement),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        {mayComplete && (
          <Button
            size="sm"
            variant="outline"
            aria-label={`Done: ${item.task}`}
            loading={saving}
            onClick={complete}
          >
            <Check data-icon="inline-start" />
            Done
          </Button>
        )}
      </div>
      {error && <ErrorNotice error={error} className="mt-3" />}
    </li>
  );
}
