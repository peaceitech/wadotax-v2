"use client";

import { useState } from "react";
import { ChevronRight, UserRoundSearch } from "lucide-react";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Identity } from "@/components/shared/identity";
import { IdentitySkeleton } from "@/components/shared/loading";
import { SearchInput } from "@/components/shared/search-input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useDebounced } from "@/hooks/use-debounced";
import { useRequest } from "@/hooks/use-request";
import { accessModeLabels, channelLabels, languageLabels } from "@/lib/labels";
import { customers } from "@/services";

// A searchable list. Customer 360 and registration are later modules.
const LIMIT = 100;

export function DirectoryPage() {
  const { openPanel, revision } = useStaff();
  const [search, setSearch] = useState("");
  const term = useDebounced(search.trim());
  const { data, error, reload } = useRequest(
    (signal) => customers.list({ search: term, limit: LIMIT }, { signal }),
    `${term} ${revision}`,
    { keepPrevious: true },
  );
  const open = ({ id }) => openPanel({ kind: "customer", customerId: id });
  const identity = (customer) => (
    <Identity
      name={customer.displayName}
      reference={customer.reference}
      onSelect={() => open(customer)}
    />
  );
  return (
    <>
      <PageHeader title="Customers" />
      <Card className="gap-0 py-0">
        <div className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between md:px-5">
          <h2 className="text-[17px] font-semibold tracking-tight">
            All customers
          </h2>
          <div className="flex items-center gap-4">
            <p
              role="status"
              className="shrink-0 text-xs text-muted-foreground max-md:order-last"
            >
              {data &&
                `${data.totalCount} ${data.totalCount === 1 ? "record" : "records"}`}
            </p>
            <SearchInput
              label="Search directory"
              placeholder="Name or customer ID"
              className="w-full md:w-72"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </div>
        <div className="border-t">
          {error ? (
            <div className="p-5">
              <ErrorNotice error={error} onRetry={reload} />
            </div>
          ) : (
            <DataTable
              label="Customers"
              loading={!data}
              loadingLabel="Loading customers"
              loadingRows={8}
              rows={data?.items ?? []}
              columns={[
                {
                  id: "customer",
                  header: "Customer",
                  skeleton: <IdentitySkeleton />,
                  cell: identity,
                },
                {
                  id: "access",
                  header: "Access",
                  cell: (item) => accessModeLabels[item.accessMode],
                },
                {
                  id: "language",
                  header: "Language",
                  cell: (item) => languageLabels[item.preferredLanguage],
                },
                {
                  id: "contact",
                  header: "Preferred contact",
                  cell: (item) => channelLabels[item.preferredChannel],
                },
                {
                  id: "open",
                  header: <span className="sr-only">Open</span>,
                  align: "end",
                  cell: (item) => (
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Open ${item.displayName}`}
                      onClick={() => open(item)}
                    >
                      <ChevronRight />
                    </Button>
                  ),
                },
              ]}
              renderCard={(item) => (
                <div className="flex items-center justify-between gap-3">
                  {identity(item)}
                  <span className="text-right text-xs text-muted-foreground">
                    {accessModeLabels[item.accessMode]}
                    <span className="block">
                      {languageLabels[item.preferredLanguage]}
                    </span>
                  </span>
                </div>
              )}
              empty={
                <EmptyState
                  icon={UserRoundSearch}
                  title="No matching customers"
                  description="Check the spelling or try a customer ID."
                  action={
                    <Button variant="outline" onClick={() => setSearch("")}>
                      Clear search
                    </Button>
                  }
                />
              }
            />
          )}
        </div>
      </Card>
      {data?.nextCursor && (
        <p className="mt-3 text-xs text-muted-foreground">
          Showing the first {LIMIT}. Search to narrow the list.
        </p>
      )}
    </>
  );
}
