"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserRoundPlus, UserRoundSearch } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Identity } from "@/components/shared/identity";
import { IdentitySkeleton, LoadingRegion } from "@/components/shared/loading";
import { RecordList } from "@/components/shared/record-list";
import { SearchInput } from "@/components/shared/search-input";
import { Button } from "@/components/ui/button";
import { customerHref } from "@/features/staff-shell/navigation";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useDebounced } from "@/hooks/use-debounced";
import { useRequest } from "@/hooks/use-request";
import { languageLabels } from "@/lib/labels";
import { customers } from "@/services";

const LIMIT = 50;

/*
 * Finds a customer and then opens their record ("find-customer") or starts
 * work for them ("choose-customer").
 */
export function CustomerPicker({ kind, service, existingOnly = false }) {
  const { openPanel, closePanel, can } = useStaff();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const term = useDebounced(search.trim());
  const { status, data, error, reload } = useRequest(
    (signal) => customers.list({ search: term, limit: LIMIT }, { signal }),
    term,
    { keepPrevious: true },
  );
  const finding = kind === "find-customer";
  const choose = (customer) =>
    openPanel({ kind: "start", customerId: customer.id, service });

  // Enter opens the only match. It asks again, because someone who types an ID
  // and presses Enter is faster than the list.
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const wanted = search.trim();
    if (!wanted) return;
    const found = await customers
      .list({ search: wanted, limit: 2 })
      .catch(() => null); // The list below shows the problem.
    if (found?.items.length !== 1 || !form.isConnected) return;
    const [customer] = found.items;
    if (!finding) return choose(customer);
    closePanel();
    router.push(customerHref(customer.id));
  }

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
      <div className="mb-2 flex min-h-9 items-center justify-between">
        <p role="status" className="text-[13px] font-medium">
          {data && `${term ? "Matches" : "Customers"} · ${data.totalCount}`}
        </p>
        {!finding && !existingOnly && can("customers.manage") && (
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
              href: finding ? customerHref(customer.id) : undefined,
              onSelect: finding ? closePanel : () => choose(customer),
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
export function CustomerHints({ customer }) {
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
