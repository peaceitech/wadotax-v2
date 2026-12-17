"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserRoundSearch } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Identity } from "@/components/shared/identity";
import { IdentitySkeleton, LoadingRegion } from "@/components/shared/loading";
import { RecordList } from "@/components/shared/record-list";
import { SearchInput } from "@/components/shared/search-input";
import { customerHref } from "@/features/staff-shell/navigation";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useDebounced } from "@/hooks/use-debounced";
import { useRequest } from "@/hooks/use-request";
import { languageLabels } from "@/lib/labels";
import { customers } from "@/services";

const LIMIT = 50;

// Finds a customer and opens their record.
export function CustomerPicker({ onChoose, exclude = [] }) {
  const { closePanel, beforeLeaveRef } = useStaff();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const term = useDebounced(search.trim());
  const type = onChoose ? "individual" : undefined;
  const { status, data, error, reload } = useRequest(
    (signal) =>
      customers.list({ type, search: term, limit: LIMIT }, { signal }),
    term,
    { keepPrevious: true },
  );

  // Enter opens the only match. It asks again, because someone who types an ID
  // and presses Enter is faster than the list.
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const wanted = search.trim();
    if (!wanted) return;
    const found = await customers
      .list({ type, search: wanted, limit: 2 })
      .catch(() => null); // The list below shows the problem.
    if (found?.items.length !== 1 || !form.isConnected) return;
    const match = found.items[0];
    if (exclude.includes(match.id)) return;
    if (onChoose) return onChoose(match);
    if (beforeLeaveRef.current?.() === false) return;
    closePanel();
    router.push(customerHref(match.id));
  }

  const items = data?.items.filter((item) => !exclude.includes(item.id));
  return (
    <>
      <p className="text-[13px] leading-relaxed text-muted-foreground">
        Search by name, customer ID, phone or email. Verify identity before
        discussing a file.
      </p>
      <form onSubmit={submit}>
        <SearchInput
          label="Find a customer"
          placeholder="Name, ID, phone or email"
          className="my-4"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </form>
      <p
        role="status"
        className="mb-2 flex min-h-9 items-center text-[13px] font-medium"
      >
        {data &&
          `${term ? "Matches" : "Customers"} · ${onChoose ? items.length : data.totalCount}`}
      </p>
      {status === "error" ? (
        <ErrorNotice error={error} onRetry={reload} />
      ) : !data ? (
        <LoadingRegion label="Loading customers" className="space-y-6 p-2">
          {[1, 2, 3, 4].map((row) => (
            <IdentitySkeleton key={row} />
          ))}
        </LoadingRegion>
      ) : items.length ? (
        <>
          <RecordList
            label="Customers"
            items={items.map((customer) => ({
              id: customer.id,
              href: onChoose ? undefined : customerHref(customer.id),
              onSelect: onChoose ? () => onChoose(customer) : closePanel,
              content: (
                <Identity
                  name={customer.displayName}
                  reference={<CustomerHints customer={customer} />}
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
          description="Check the spelling, or try a customer ID or phone number."
        />
      )}
    </>
  );
}

// ID and language, then part of the phone and email. Enough to tell similar
// names apart, but not proof of who is calling.
function CustomerHints({ customer }) {
  return (
    <>
      {customer.reference} · {languageLabels[customer.preferredLanguage]}
      <span className="block wrap-anywhere">
        {[customer.phoneHint, customer.emailHint].filter(Boolean).join(" · ") ||
          "No phone or email"}
      </span>
    </>
  );
}
