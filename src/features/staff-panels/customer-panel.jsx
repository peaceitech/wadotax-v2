"use client";

import { Plus } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Identity } from "@/components/shared/identity";
import { CardSkeleton } from "@/components/shared/loading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useStaff } from "@/features/staff-shell/staff-context";
import { StatusBadge } from "@/features/work-queue/status-badge";
import { useRequest } from "@/hooks/use-request";
import {
  accessModeLabels,
  channelLabels,
  customerTypeLabels,
  languageLabels,
  serviceLabels,
} from "@/lib/labels";
import { customers, engagements } from "@/services";
import { Facts } from "./facts";
import { RecordDetail, RecordList } from "./record-list";

// A summary. The complete Customer 360 page is a later module.
export function CustomerPanel({ customerId }) {
  const { openPanel, revision } = useStaff();
  const { data, error, reload } = useRequest(async (signal) => {
    const [customer, history] = await Promise.all([
      customers.get({ id: customerId }, { signal }),
      engagements.list(
        { customerId, includeClosed: true, limit: 100 },
        { signal },
      ),
    ]);
    return { customer, history: history.items };
  }, `${customerId} ${revision}`);
  if (error) return <ErrorNotice error={error} onRetry={reload} />;
  if (!data) return <CardSkeleton label="Loading customer" />;

  const { customer, history } = data;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-soft p-4">
        <Identity
          name={customer.displayName}
          reference={customer.reference}
          className="text-base"
        />
        <Badge variant={customer.identityVerified ? "success" : "warning"}>
          {customer.identityVerified
            ? "Identity verified"
            : "Identity not verified"}
        </Badge>
      </div>
      <Facts
        items={[
          ["Customer type", customerTypeLabels[customer.type]],
          ["Access", accessModeLabels[customer.accessMode]],
          ["Preferred language", languageLabels[customer.preferredLanguage]],
          ["Preferred contact", channelLabels[customer.preferredChannel]],
        ]}
      />
      <div className="mt-5 mb-2 flex items-center justify-between">
        <h3 className="text-[13px] font-semibold">Service history</h3>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => openPanel({ kind: "start", customerId })}
        >
          <Plus data-icon="inline-start" />
          New engagement
        </Button>
      </div>
      {history.length ? (
        <RecordList
          label="Service history"
          items={history.map((item) => ({
            id: item.id,
            onSelect: () =>
              openPanel({ kind: "engagement", engagementId: item.id }),
            content: (
              <>
                {serviceLabels[item.service]} · {item.taxYear}
                <RecordDetail>{item.reference}</RecordDetail>
              </>
            ),
            end: item.closedAt ? (
              <Badge variant="secondary">Closed</Badge>
            ) : (
              <StatusBadge status={item.status} priority={item.priority} />
            ),
          }))}
        />
      ) : (
        <p className="py-4 text-sm text-muted-foreground">No services yet.</p>
      )}
    </>
  );
}
