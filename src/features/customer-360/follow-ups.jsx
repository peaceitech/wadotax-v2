"use client";

import { CalendarPlus, Check, PenLine } from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Button } from "@/components/ui/button";
import { useStaff } from "@/features/staff-shell/staff-context";
import { getTaskHref } from "@/features/tasks/task-links";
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
  const { refresh, notify, openPanel } = useStaff();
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
        {item.source === "document" && (
          <ButtonLink
            size="sm"
            variant="outline"
            aria-label={`Open: ${item.task}`}
            href={getTaskHref(item)}
          >
            Open
          </ButtonLink>
        )}
        {item.mayEdit && (
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={`Edit: ${item.task}`}
            onClick={() => openPanel({ kind: "task", task: item })}
          >
            <PenLine />
          </Button>
        )}
        {item.mayComplete && (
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
