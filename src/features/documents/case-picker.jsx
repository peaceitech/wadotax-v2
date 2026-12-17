"use client";

import { useState } from "react";
import { FolderOpen } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { SearchInput } from "@/components/shared/search-input";
import { Button } from "@/components/ui/button";
import { useDebounced } from "@/hooks/use-debounced";
import { useRequest } from "@/hooks/use-request";
import { engagements } from "@/services";
import { describeCase } from "./parts";

const LIMIT = 5;

/*
 * Chooses one open case. Each year and service of a customer is its own row,
 * so nothing is filed under a name alone. `value` is an engagement or null.
 */
export function CasePicker({ value, onChange, error }) {
  return (
    <div role="group" aria-label="Customer and case">
      <p aria-hidden="true" className="mb-2 text-sm font-medium">
        Customer and case
      </p>
      {value ? (
        <div className="flex items-center gap-3 rounded-xl bg-soft p-3.5">
          <CaseText engagement={value} />
          <Button
            size="sm"
            variant="outline"
            className="ml-auto"
            onClick={() => onChange(null)}
          >
            Change
          </Button>
        </div>
      ) : (
        <Search onChange={onChange} />
      )}
      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function Search({ onChange }) {
  const [search, setSearch] = useState("");
  const term = useDebounced(search.trim());
  const { data, error, reload } = useRequest(
    (signal) => engagements.list({ search: term, limit: LIMIT }, { signal }),
    term,
    { keepPrevious: true },
  );
  return (
    <>
      <SearchInput
        label="Find a case"
        placeholder="Name, customer ID or case ID"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        // Enter chooses the only match. It never submits the form around it.
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          if (term === search.trim() && data?.items.length === 1)
            onChange(data.items[0]);
        }}
      />
      {error && <ErrorNotice error={error} onRetry={reload} className="mt-3" />}
      {!error && data && (
        <>
          <ul aria-label="Cases" className="mt-2 divide-y">
            {data.items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onChange(item)}
                  className="flex min-h-13 w-full items-center gap-3 rounded-md px-1.5 py-2 text-left outline-none hover:bg-hover focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <FolderOpen
                    aria-hidden="true"
                    className="size-4 shrink-0 text-info"
                  />
                  <CaseText engagement={item} />
                </button>
              </li>
            ))}
          </ul>
          <p role="status" className="mt-2 text-xs text-muted-foreground">
            {!data.items.length
              ? "No open case matches."
              : data.nextCursor && "Search to see more cases."}
          </p>
        </>
      )}
    </>
  );
}

const CaseText = ({ engagement }) => (
  <span className="min-w-0 text-[13px] font-medium wrap-anywhere">
    {engagement.customer.displayName} · {engagement.customer.reference}
    <span className="block text-xs font-normal text-muted-foreground">
      {describeCase(engagement)}
    </span>
  </span>
);
