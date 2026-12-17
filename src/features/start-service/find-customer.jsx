"use client";

import { Search, UserRoundPlus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { IdentitySkeleton, LoadingRegion } from "@/components/shared/loading";
import { SearchInput } from "@/components/shared/search-input";
import { Button } from "@/components/ui/button";
import { useDebounced } from "@/hooks/use-debounced";
import { useRequest } from "@/hooks/use-request";
import { useStaff } from "@/features/staff-shell/staff-context";
import { customers } from "@/services";
import { CustomerRow } from "./customer-row";
import styles from "./start.module.css";

const LIMIT = 5;

// `onCreate` is missing when only returning customers apply.
export function FindCustomer({ search, onSearch, onSelect, onCreate }) {
  const { revision } = useStaff();
  const term = useDebounced(search.trim());
  const { data, error, reload } = useRequest(
    (signal) => customers.list({ search: term, limit: LIMIT }, { signal }),
    `${term} ${revision}`,
    { keepPrevious: true },
  );

  // Enter chooses the only match. It asks again, because someone who types an
  // ID and presses Enter is faster than the list.
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const wanted = search.trim();
    if (!wanted) return;
    const found = await customers
      .list({ search: wanted, limit: 2 })
      .catch(() => null); // The list below shows the problem.
    if (found?.items.length === 1 && form.isConnected) onSelect(found.items[0]);
  }

  return (
    <>
      <div className={styles.heading}>
        <h2>Find a customer</h2>
        {onCreate && (
          <Button size="sm" className={styles.newButton} onClick={onCreate}>
            <UserRoundPlus data-icon="inline-start" />
            New customer
          </Button>
        )}
      </div>
      <form onSubmit={submit} role="search">
        <SearchInput
          label="Find a customer"
          placeholder="Name, client ID, phone or email"
          className="mt-4 mb-5 [&_input]:h-12 [&_input]:rounded-[11px] [&_input]:bg-soft"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
        />
      </form>
      <div className="flex justify-between gap-3 pb-3 text-xs text-muted-foreground">
        <p className="font-medium">{term ? "Matches" : "Customer directory"}</p>
        <p role="status">
          {data && !error && `${data.items.length} of ${data.totalCount}`}
        </p>
      </div>
      {error ? (
        <ErrorNotice error={error} onRetry={reload} />
      ) : !data ? (
        <LoadingRegion
          label="Loading customers"
          className="space-y-9 border-t px-1 py-5"
        >
          {Array.from({ length: LIMIT }, (_, row) => (
            <IdentitySkeleton key={row} />
          ))}
        </LoadingRegion>
      ) : data.items.length ? (
        <>
          <ul aria-label="Customers" className="divide-y border-t">
            {data.items.map((customer) => (
              <li key={customer.id}>
                <CustomerRow customer={customer} onSelect={onSelect} />
              </li>
            ))}
          </ul>
          {data.nextCursor && (
            <p className="mt-2 text-xs text-muted-foreground">
              Search to narrow the list.
            </p>
          )}
        </>
      ) : (
        <div className="border-t">
          <EmptyState
            icon={Search}
            title="No matching customers"
            description="Check the spelling or try a different phone number."
            action={
              onCreate && (
                <Button variant="outline" onClick={onCreate}>
                  <UserRoundPlus data-icon="inline-start" />
                  Register new customer
                </Button>
              )
            }
          />
        </div>
      )}
    </>
  );
}
