"use client";

import { Wallet } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { CardSkeleton } from "@/components/shared/loading";
import { Pager } from "@/components/shared/pager";
import { SearchInput } from "@/components/shared/search-input";
import { Entry } from "@/components/shared/section";
import { invoiceHref } from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useDebounced } from "@/hooks/use-debounced";
import { useListState } from "@/hooks/use-list-state";
import { usePagedList } from "@/hooks/use-paged-list";
import { paymentMethodLabels } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { payments } from "@/services";
import { BillingError, formatDay } from "./parts";

// Every payment that was recorded, newest first. Each opens its invoice.
export function PaymentsPage() {
  const { revision } = useStaff();
  const [{ search, pages }, change] = useListState("payments", {
    search: "",
    pages: null,
  });
  const term = useDebounced(search.trim());
  const { data, error, reload, updating, pager } = usePagedList(
    payments.list,
    { search: term, limit: 10 },
    { pages, setPages: (next) => change({ pages: next }), revision },
  );
  return (
    <>
      <PageHeader
        title="Payments"
        detail="Recorded by staff, newest first"
        back={null}
        start={false}
      />
      {error ? (
        <BillingError error={error} onRetry={reload} />
      ) : (
        <>
          <SearchInput
            label="Search payments"
            placeholder="Search customer, invoice or reference"
            className="mb-4 max-w-[480px]"
            value={search}
            onChange={(event) => change({ search: event.target.value })}
          />
          {!data ? (
            <CardSkeleton label="Loading payments" />
          ) : (
            <div
              className="overflow-hidden rounded-[15px] border bg-card text-[13px] transition-opacity data-[updating=true]:opacity-60"
              data-updating={updating}
            >
              {data.items.length ? (
                <ul
                  aria-label="Payments"
                  className="-mt-px px-4 min-[571px]:px-5"
                >
                  {data.items.map((item) => (
                    <Entry
                      key={item.id}
                      icon={Wallet}
                      tone="green"
                      title={`${item.customer.displayName} · ${item.invoice.reference}`}
                      detail={[
                        paymentMethodLabels[item.method],
                        item.reference,
                        formatDay(item.receivedOn),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      end={
                        <b className="text-sm font-semibold">
                          {formatMoney(item.amountCents)}
                        </b>
                      }
                      href={invoiceHref(item.invoice.id)}
                    />
                  ))}
                </ul>
              ) : (
                <EmptyState
                  icon={Wallet}
                  title="No payments found"
                  description="Check the spelling, or try an invoice number."
                />
              )}
              <Pager {...pager} />
            </div>
          )}
        </>
      )}
    </>
  );
}
