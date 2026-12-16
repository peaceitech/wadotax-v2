"use client";

import { CircleCheck } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import { useStaff } from "@/features/staff-shell/staff-context";
import { getDueText } from "@/features/work-queue/due-date";
import { useRequest } from "@/hooks/use-request";
import { serviceLabels } from "@/lib/labels";
import { engagements } from "@/services";
import { RecordDetail, RecordList } from "./record-list";

export function AlertsPanel() {
  const { openPanel, revision } = useStaff();
  const { status, data, error, reload } = useRequest(
    (signal) => engagements.list({ view: "alerts", limit: 100 }, { signal }),
    revision,
  );
  return (
    <>
      <p className="mb-3 text-[13px] text-muted-foreground">
        Urgent cases and overdue work across the team.
      </p>
      {error ? (
        <ErrorNotice error={error} onRetry={reload} />
      ) : status === "empty" ? (
        <EmptyState
          icon={CircleCheck}
          title="Nothing needs attention"
          description="There is no urgent or overdue work."
        />
      ) : !data ? (
        <CardSkeleton label="Loading alerts" />
      ) : (
        <RecordList
          label="Priority alerts"
          items={data.items.map((item) => ({
            id: item.id,
            onSelect: () =>
              openPanel({ kind: "engagement", engagementId: item.id }),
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
      )}
    </>
  );
}
