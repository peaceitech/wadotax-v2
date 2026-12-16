"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Inbox,
  SlidersHorizontal,
} from "lucide-react";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Identity } from "@/components/shared/identity";
import { IdentitySkeleton } from "@/components/shared/loading";
import { SearchInput } from "@/components/shared/search-input";
import { Button } from "@/components/ui/button";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useDebounced } from "@/hooks/use-debounced";
import { usePreferences } from "@/hooks/use-preferences";
import { useRequest } from "@/hooks/use-request";
import { workScopes } from "@/lib/constants";
import {
  accessModeLabels,
  nextActionLabels,
  serviceLabels,
  workViewLabels,
} from "@/lib/labels";
import { getNextAction } from "@/lib/workflow/work-queue";
import { engagements } from "@/services";
import { DueDate } from "./due-date";
import { StatusBadge } from "./status-badge";
import { WorkFilters } from "./work-filters";
import styles from "./work-queue.module.css";

// "Maya Bekele" becomes "Maya B."
function ownerName(owner) {
  if (!owner) return "Unassigned";
  const [first, ...rest] = owner.displayName.split(/\s+/);
  return rest.length ? `${first} ${rest.at(-1)[0]}.` : first;
}

/*
 * Open engagements with search, sorting, filters, tabs and pages.
 * `base` holds the filters that define the page, such as { view: "urgent" }.
 * Staff can narrow the list further but not remove them.
 * Give it a new key when `base` changes.
 */
export function WorkQueue({ title, base = {} }) {
  const { revision, openPanel } = useStaff();
  const [{ pageSize }] = usePreferences();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({});
  const [scope, setScope] = useState("all");
  const [order, setOrder] = useState(null);
  const [filtering, setFiltering] = useState(false);
  const term = useDebounced(search.trim());

  const query = {
    ...filters,
    ...base,
    search: term,
    scope,
    ...order,
    limit: pageSize,
  };
  // Cursors of the pages so far. Another query starts again at the first.
  const queryKey = JSON.stringify(query);
  const [pages, setPages] = useState({ queryKey, cursors: [null] });
  const cursors = pages.queryKey === queryKey ? pages.cursors : [null];
  const cursor = cursors.at(-1);
  // Kept with the items, so the range always describes what is on screen.
  const first = (cursors.length - 1) * pageSize + 1;

  const { status, data, error, reload } = useRequest(
    async (signal) => ({
      ...(await engagements.list({ ...query, cursor }, { signal })),
      first,
    }),
    `${queryKey} ${cursor} ${revision}`,
    { keepPrevious: true },
  );

  const updating = status === "loading" && Boolean(data);
  const filterCount = Object.keys(filters).length;
  const narrowed = filterCount > 0 || term !== "" || scope !== "all";
  const tabs = workScopes.filter((item) => item !== base.view);

  function clear() {
    setSearch("");
    setFilters({});
    setScope("all");
  }
  // Ascending, then descending, then back to priority order.
  function sortBy(sort) {
    setOrder(
      order?.sort !== sort
        ? { sort, direction: "asc" }
        : order.direction === "asc"
          ? { sort, direction: "desc" }
          : null,
    );
  }

  const openCustomer = ({ customer }) =>
    openPanel({ kind: "customer", customerId: customer.id });
  const nextAction = (item) => (
    <button
      type="button"
      className={styles.action}
      aria-label={`${nextActionLabels[getNextAction(item)]} for ${item.customer.displayName}, ${serviceLabels[item.service]}`}
      onClick={() => openPanel({ kind: "engagement", engagementId: item.id })}
    >
      {nextActionLabels[getNextAction(item)]}
      <ArrowRight />
    </button>
  );
  const identity = (item) => (
    <Identity
      name={item.customer.displayName}
      reference={item.customer.reference}
      onSelect={() => openCustomer(item)}
      className={styles.identity}
    />
  );
  const service = (item) => (
    <div className={styles.service}>
      {serviceLabels[item.service]}
      <small>
        {item.taxYear} · {accessModeLabels[item.customer.accessMode]}
      </small>
    </div>
  );

  const sortable = (id, label, column) => {
    const direction = order?.sort === id ? order.direction : null;
    const Icon = { asc: ArrowUp, desc: ArrowDown }[direction] ?? ArrowUpDown;
    return {
      id,
      header: (
        <button
          type="button"
          className={styles.sort}
          data-active={Boolean(direction)}
          title={
            { asc: "Sort descending", desc: "Return to priority order" }[
              direction
            ] ?? "Sort ascending"
          }
          onClick={() => sortBy(id)}
        >
          {label}
          <Icon aria-hidden="true" />
        </button>
      ),
      sorted: { asc: "ascending", desc: "descending" }[direction] ?? "none",
      ...column,
    };
  };
  const columns = [
    sortable("customer", "Customer", {
      cell: identity,
      skeleton: <IdentitySkeleton />,
    }),
    sortable("service", "Service", { cell: service }),
    sortable("status", "Status", {
      cell: (item) => (
        <StatusBadge status={item.status} priority={item.priority} />
      ),
    }),
    sortable("owner", "Owner", {
      className: styles.owner,
      cell: ({ owner }) => ownerName(owner),
    }),
    sortable("due", "Due", {
      cell: ({ dueOn, owner }) => (
        <>
          <DueDate dueOn={dueOn} />
          <small className={styles.narrowOwner}>{ownerName(owner)}</small>
        </>
      ),
    }),
    { id: "next", header: "Next action", align: "end", cell: nextAction },
  ];

  return (
    <section className={styles.queue} aria-labelledby="work-queue-title">
      <div className={styles.head}>
        <h2 id="work-queue-title">
          {title}
          {data && (
            <span role="status" aria-label={`${data.totalCount} items`}>
              {data.totalCount}
            </span>
          )}
        </h2>
        <div className={styles.tools}>
          <SearchInput
            label="Search work queue"
            placeholder="Search queue"
            className={styles.search}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Button
            variant="outline"
            size="sm"
            className={styles.filter}
            onClick={() => setFiltering(true)}
          >
            <SlidersHorizontal />
            Filters
            {filterCount > 0 && <b>{filterCount}</b>}
          </Button>
        </div>
      </div>
      <div role="group" aria-label="Show" className={styles.tabs}>
        {tabs.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={scope === item}
            onClick={() => setScope(item)}
          >
            {workViewLabels[item]}
            {data && <small>{data.scopeCounts[item]}</small>}
          </button>
        ))}
      </div>

      {error ? (
        <div className="p-5">
          <ErrorNotice error={error} onRetry={reload} />
        </div>
      ) : (
        <div className={styles.list} data-updating={updating}>
          <DataTable
            label={title}
            columns={columns}
            rows={data?.items ?? []}
            loading={!data}
            loadingLabel="Loading work"
            loadingRows={pageSize}
            renderCard={(item) => (
              <div className={styles.card}>
                {identity(item)}
                <StatusBadge status={item.status} priority={item.priority} />
                {service(item)}
                <div className="text-right">
                  <DueDate dueOn={item.dueOn} prefix="Due" />
                  <small>{ownerName(item.owner)}</small>
                </div>
                {nextAction(item)}
              </div>
            )}
            empty={
              <EmptyState
                icon={Inbox}
                title="No work matches this view"
                description={
                  narrowed
                    ? "Try another name, ID or filter."
                    : "New work appears here when it is added."
                }
                action={
                  narrowed && (
                    <Button variant="outline" onClick={clear}>
                      Clear filters
                    </Button>
                  )
                }
              />
            }
          />
        </div>
      )}

      {data && !error && data.totalCount > 0 && (
        <div className={styles.footer}>
          <p>
            {data.first}–{data.first + data.items.length - 1} of{" "}
            {data.totalCount} items
          </p>
          <div>
            <button
              type="button"
              aria-label="Previous page"
              disabled={cursors.length === 1 || updating}
              onClick={() =>
                setPages({ queryKey, cursors: cursors.slice(0, -1) })
              }
            >
              <ChevronLeft />
            </button>
            <button
              type="button"
              aria-label="Next page"
              disabled={!data.nextCursor || updating}
              onClick={() =>
                setPages({ queryKey, cursors: [...cursors, data.nextCursor] })
              }
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      )}

      <WorkFilters
        open={filtering}
        filters={filters}
        fixed={Object.keys(base)}
        onClose={() => setFiltering(false)}
        onApply={(next) => {
          setFilters(next);
          setFiltering(false);
        }}
      />
    </section>
  );
}
