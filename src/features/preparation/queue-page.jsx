"use client";

import Link from "next/link";
import { ChevronRight, FolderSearch } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import { Pager } from "@/components/shared/pager";
import { SearchInput } from "@/components/shared/search-input";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { describePeriod } from "@/features/engagements/period";
import { preparationHref } from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { getDuePhrase } from "@/features/work-queue/due-date";
import { ownerName } from "@/features/work-queue/work-queue";
import { useDebounced } from "@/hooks/use-debounced";
import { useListState } from "@/hooks/use-list-state";
import { usePagedList } from "@/hooks/use-paged-list";
import { preparationViews } from "@/lib/constants";
import { preparationViewLabels, serviceLabels } from "@/lib/labels";
import { preparations } from "@/services";
import { describeProgress, PreparationBadge } from "./parts";
import styles from "./preparation.module.css";

// Every case that is ready to prepare, in preparation or in review.
export function PreparationQueue() {
  const { revision } = useStaff();
  const [{ view, search, pages }, change] = useListState("preparation", {
    view: "all",
    search: "",
    pages: null,
  });
  const term = useDebounced(search.trim());
  const { data, error, reload, updating, pager } = usePagedList(
    preparations.list,
    { view, search: term, limit: 10 },
    { pages, setPages: (next) => change({ pages: next }), revision },
  );
  return (
    <>
      <PageHeader
        title="Case preparation"
        detail="Check, review and authorize each case."
        back={null}
        start={false}
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput
          label="Search cases"
          placeholder="Search cases or customers"
          className="w-full min-[811px]:max-w-[340px]"
          value={search}
          onChange={(event) => change({ search: event.target.value })}
        />
        <div className="-mx-1 max-w-full overflow-x-auto p-1">
          <SegmentedControl
            label="Stage"
            value={view}
            onChange={(next) => change({ view: next })}
            className="whitespace-nowrap"
            options={preparationViews.map((value) => ({
              value,
              label: data
                ? `${preparationViewLabels[value]} ${data.viewCounts[value]}`
                : preparationViewLabels[value],
            }))}
          />
        </div>
      </div>
      {error ? (
        <ErrorNotice error={error} onRetry={reload} />
      ) : !data ? (
        <CardSkeleton label="Loading cases" />
      ) : (
        <div
          className="overflow-hidden rounded-[15px] border bg-card transition-opacity data-[updating=true]:opacity-60"
          data-updating={updating}
        >
          {data.items.length ? (
            <ul aria-label="Cases" className="divide-y">
              {data.items.map((item) => (
                <li key={item.id}>
                  <Case item={item} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={FolderSearch}
              title="No cases here"
              description="Cases appear when their intake and documents are complete."
            />
          )}
          <Pager {...pager} />
        </div>
      )}
    </>
  );
}

function Case({ item }) {
  const { preparation, customer } = item;
  const { confirmed, total } = preparation;
  return (
    <Link href={preparationHref(item.id)} className={styles.case}>
      <span>
        <b>{customer.displayName}</b>
        <small>
          {serviceLabels[item.service]} · {describePeriod(item)[1]} ·{" "}
          {item.reference}
        </small>
      </span>
      <span>
        {ownerName(item.owner)}
        <small>{getDuePhrase(item.dueOn)}</small>
      </span>
      <span className={styles.progress}>
        <small>{describeProgress(preparation)}</small>
        <i aria-hidden="true">
          <i style={{ width: `${(confirmed * 100) / total}%` }} />
        </i>
      </span>
      <span>
        <PreparationBadge item={item} />
      </span>
      <ChevronRight aria-hidden="true" />
    </Link>
  );
}
