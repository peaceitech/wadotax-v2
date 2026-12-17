"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Bell, CircleCheck } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { RecordDetail, RecordList } from "@/components/shared/record-list";
import { getDueText } from "@/features/work-queue/due-date";
import { useRequest } from "@/hooks/use-request";
import { serviceLabels } from "@/lib/labels";
import { engagements } from "@/services";
import { engagementHref, workHref } from "./navigation";
import { useStaff } from "./staff-context";

// The bell, and the urgent or overdue work behind it.
export function AlertsMenu({ count, showDot, className, dotClassName }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={
          showDot ? `Priority alerts, ${count} open` : "Priority alerts"
        }
        className={className}
      >
        <Bell />
        {showDot && <span className={dotClassName} />}
      </PopoverTrigger>
      <PopoverContent>
        <PopoverTitle>Priority alerts</PopoverTitle>
        <p className="mt-0.5 mb-2 text-xs text-muted-foreground">
          Urgent cases and overdue work across the team.
        </p>
        <Alerts onSelect={close} />
        <Link
          href={workHref({ view: "alerts" })}
          onClick={close}
          className="mt-2 flex min-h-11 items-center justify-center gap-2 rounded-lg text-[13px] font-medium text-info outline-none hover:bg-hover focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          View as a list
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </PopoverContent>
    </Popover>
  );
}

function Alerts({ onSelect }) {
  const { revision } = useStaff();
  const { status, data, error, reload } = useRequest(
    (signal) => engagements.list({ view: "alerts", limit: 100 }, { signal }),
    revision,
  );
  if (error) return <ErrorNotice error={error} onRetry={reload} />;
  if (status === "empty")
    return (
      <EmptyState
        icon={CircleCheck}
        title="Nothing needs attention"
        description="There is no urgent or overdue work."
      />
    );
  if (!data) return <CardSkeleton label="Loading alerts" />;
  return (
    <RecordList
      label="Priority alerts"
      items={data.items.map((item) => ({
        id: item.id,
        href: engagementHref(item.id),
        onSelect,
        content: (
          <>
            {item.customer.displayName}
            <RecordDetail>
              {[
                serviceLabels[item.service],
                getDueText(item.dueOn),
                item.owner?.displayName ?? "Unassigned",
              ].join(" · ")}
            </RecordDetail>
          </>
        ),
      }))}
    />
  );
}
