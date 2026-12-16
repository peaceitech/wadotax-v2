"use client";

import { useState } from "react";
import { ArrowRight, Eye, FileText } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { PreviewDrawer } from "@/components/shared/preview-drawer";
import {
  Details,
  Entry,
  EntryNote,
  Loaded,
  Section,
  SectionAction,
} from "@/components/shared/section";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useSave } from "@/hooks/use-save";
import { formatMoment } from "@/lib/dates";
import { getWorkLabel, requirementStatusLabels } from "@/lib/labels";
import { documentRequirements, isFictional } from "@/services";

const filters = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "reviewed", label: "Reviewed" },
];
const variants = {
  missing: "warning",
  received: "review",
  accepted: "success",
  not_needed: "secondary",
};
const isReviewed = ({ status }) => ["accepted", "not_needed"].includes(status);

/*
 * A document checklist. `request` is a useRequest result of
 * documentRequirements.list.
 */
export function DocumentList({ request, customer, onRequest, showService }) {
  const { can } = useStaff();
  const [filter, setFilter] = useState("all");
  const [openId, setOpenId] = useState(null);
  const items = request.data?.items ?? [];
  const reviewed = items.filter(isReviewed).length;
  const shown = items.filter(
    (item) => filter === "all" || isReviewed(item) === (filter === "reviewed"),
  );
  return (
    <Section
      title="Documents"
      count={request.data && items.length}
      action={
        onRequest &&
        can("documents.request") && (
          <SectionAction onClick={onRequest}>
            Request files
            <ArrowRight data-icon="inline-end" />
          </SectionAction>
        )
      }
    >
      <Loaded request={request} label="Loading documents">
        {() =>
          items.length ? (
            <>
              <Progress done={reviewed} total={items.length} />
              <SegmentedControl
                label="Show documents"
                className="mb-3"
                value={filter}
                onChange={setFilter}
                options={filters}
              />
              {shown.length ? (
                <ul>
                  {shown.map((item) => (
                    <Entry
                      key={item.id}
                      icon={FileText}
                      title={item.label}
                      detail={[
                        showService && getWorkLabel(item.engagement),
                        item.status === "missing" &&
                          item.requestedAt &&
                          `Requested ${formatMoment(item.requestedAt)}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      onSelect={() => setOpenId(item.id)}
                      endIcon={Eye}
                      end={
                        <Badge variant={variants[item.status]}>
                          {requirementStatusLabels[item.status]}
                        </Badge>
                      }
                    />
                  ))}
                </ul>
              ) : (
                <EntryNote>No documents in this view.</EntryNote>
              )}
            </>
          ) : (
            <EntryNote>No documents are needed right now.</EntryNote>
          )
        }
      </Loaded>
      <DocumentPreview
        item={items.find(({ id }) => id === openId)}
        customer={customer}
        onClose={() => setOpenId(null)}
      />
    </Section>
  );
}

function Progress({ done, total }) {
  return (
    <div className="mb-3.5 rounded-xl bg-soft px-4 pt-3 pb-4">
      <div className="flex justify-between gap-3">
        <p className="font-semibold">
          {done} of {total} reviewed
        </p>
        <p className="text-xs text-muted-foreground">{total - done} pending</p>
      </div>
      <div
        aria-hidden="true"
        className="mt-2.5 h-[7px] overflow-hidden rounded-full bg-border"
      >
        <div
          className="h-full rounded-full bg-metric-inquiries"
          style={{ width: `${(done * 100) / total}%` }}
        />
      </div>
    </div>
  );
}

// What staff can record at each status: [next status, label, confirmation].
const steps = {
  missing: [
    ["received", "Record as received", "received"],
    ["not_needed", "Not needed", "marked as not needed"],
  ],
  received: [
    ["accepted", "Mark reviewed", "reviewed"],
    ["missing", "Wrong file, ask again", "marked as missing"],
  ],
  accepted: [["received", "Review again", "returned to review"]],
  not_needed: [["missing", "Needed after all", "marked as missing"]],
};

function DocumentPreview({ item, customer, onClose }) {
  const { refresh, notify, can } = useStaff();
  const { saving, error, save } = useSave();
  // The last document stays in place while the drawer closes.
  const [shown, setShown] = useState(item);
  if (item && item !== shown) setShown(item);
  if (!shown) return null;
  const { id, version, label, status, documents, engagement } = shown;
  const open = !engagement.closedAt;
  const mayReview = can("documents.review");

  async function record(next, result) {
    const saved = await save(() =>
      documentRequirements.update({ id, version, status: next }),
    );
    if (!saved) return;
    refresh();
    onClose();
    notify(`${label} ${result}`);
  }

  return (
    <PreviewDrawer open={Boolean(item)} title="Document" onClose={onClose}>
      <div className="grid h-32 place-items-center rounded-2xl bg-soft text-info">
        <FileText aria-hidden="true" className="size-12" />
      </div>
      <h3 className="mt-4 text-base font-semibold wrap-anywhere">{label}</h3>
      <Details
        className="mt-2 divide-y"
        items={[
          ["Customer", customer.displayName],
          ["Customer ID", customer.reference],
          ["Service", getWorkLabel(engagement)],
          ["Status", requirementStatusLabels[status]],
          ...documents.map((file) => [
            file.fileName,
            `Received ${formatMoment(file.receivedAt)}`,
          ]),
        ]}
      />
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        {isFictional && "No taxpayer file is attached in this demonstration. "}
        {!open
          ? "This case is completed, so its documents cannot change."
          : !mayReview && "Your role can see this checklist but not change it."}
      </p>
      {error && <ErrorNotice error={error} className="mt-4" />}
      {open && mayReview && (
        <div className="mt-5 space-y-2.5">
          {steps[status].map(([next, action, result], index) => (
            <Button
              key={next}
              className="w-full"
              variant={index ? "ghost" : "default"}
              disabled={saving}
              onClick={() => record(next, result)}
            >
              {action}
            </Button>
          ))}
        </div>
      )}
    </PreviewDrawer>
  );
}
