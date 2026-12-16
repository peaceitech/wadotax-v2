"use client";

import { useState } from "react";
import { UserRoundPlus, UserRoundSearch } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Identity } from "@/components/shared/identity";
import { IdentitySkeleton, LoadingRegion } from "@/components/shared/loading";
import { SearchInput } from "@/components/shared/search-input";
import { Button } from "@/components/ui/button";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useDebounced } from "@/hooks/use-debounced";
import { useRequest } from "@/hooks/use-request";
import { languageLabels } from "@/lib/labels";
import { customers } from "@/services";
import { RecordList } from "./record-list";

const LIMIT = 50;

/*
 * Finds a customer and then opens their record ("find-customer") or starts
 * work for them ("choose-customer").
 */
export function CustomerPicker({ kind, service, existingOnly = false }) {
  const { openPanel } = useStaff();
  const [search, setSearch] = useState("");
  const term = useDebounced(search.trim());
  const { status, data, error, reload } = useRequest(
    (signal) => customers.list({ search: term, limit: LIMIT }, { signal }),
    term,
    { keepPrevious: true },
  );
  const finding = kind === "find-customer";
  const select = (customer) =>
    openPanel(
      finding
        ? { kind: "customer", customerId: customer.id }
        : { kind: "start", customerId: customer.id, service },
    );

  return (
    <>
      <p className="text-[13px] leading-relaxed text-muted-foreground">
        Search by name or customer ID. Verify identity before discussing a file.
      </p>
      <SearchInput
        label="Find a customer"
        placeholder="Name or customer ID"
        className="my-4"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <div className="mb-2 flex min-h-9 items-center justify-between">
        <p role="status" className="text-[13px] font-medium">
          {data && `${term ? "Matches" : "Customers"} · ${data.totalCount}`}
        </p>
        {!finding && !existingOnly && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              openPanel({
                kind: "start",
                title: "New customer",
                name: search.trim(),
                service,
              })
            }
          >
            <UserRoundPlus data-icon="inline-start" />
            Create new
          </Button>
        )}
      </div>
      {status === "error" ? (
        <ErrorNotice error={error} onRetry={reload} />
      ) : !data ? (
        <LoadingRegion label="Loading customers" className="space-y-6 p-2">
          {[1, 2, 3, 4].map((row) => (
            <IdentitySkeleton key={row} />
          ))}
        </LoadingRegion>
      ) : data.items.length ? (
        <>
          <RecordList
            label="Customers"
            items={data.items.map((customer) => ({
              id: customer.id,
              onSelect: () => select(customer),
              content: (
                <Identity
                  name={customer.displayName}
                  reference={`${customer.reference} · ${languageLabels[customer.preferredLanguage]}`}
                />
              ),
            }))}
          />
          {data.nextCursor && (
            <p className="mt-4 text-xs text-muted-foreground">
              Showing the first {LIMIT}. Search to narrow the list.
            </p>
          )}
        </>
      ) : (
        <EmptyState
          icon={UserRoundSearch}
          title="No matching customers"
          description="Check the spelling or try a customer ID."
        />
      )}
    </>
  );
}
