"use client";

import { ChevronRight, UserRoundSearch } from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Identity } from "@/components/shared/identity";
import { IdentitySkeleton } from "@/components/shared/loading";
import { Pager } from "@/components/shared/pager";
import { SearchInput } from "@/components/shared/search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { customerHref } from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useDebounced } from "@/hooks/use-debounced";
import { useListState } from "@/hooks/use-list-state";
import { usePagedList } from "@/hooks/use-paged-list";
import { usePreferences } from "@/hooks/use-preferences";
import { accessModes, customerTypes, languages } from "@/lib/constants";
import {
  accessModeLabels,
  customerTypeLabels,
  languageLabels,
  toOptions,
} from "@/lib/labels";
import { customers } from "@/services";
import { DIRECTORY, emptyDirectory } from "./directory-state";

const ANY = "any";
const filterFields = [
  {
    key: "accessMode",
    label: "Access",
    any: "Access",
    options: toOptions(accessModes, accessModeLabels),
  },
  {
    key: "preferredLanguage",
    label: "Language",
    any: "Language",
    options: toOptions(languages, languageLabels),
  },
  {
    key: "type",
    label: "Customer type",
    any: "Type",
    options: toOptions(customerTypes, customerTypeLabels),
  },
];

export function DirectoryPage() {
  const { revision } = useStaff();
  const [{ pageSize }] = usePreferences();
  const [{ search, filters, pages }, change] = useListState(
    DIRECTORY,
    emptyDirectory,
  );
  const term = useDebounced(search.trim());
  const { data, error, reload, updating, pager } = usePagedList(
    customers.list,
    { ...filters, search: term, limit: pageSize },
    { pages, setPages: (next) => change({ pages: next }), revision },
  );

  const identity = (customer) => (
    <Identity
      name={customer.displayName}
      reference={customer.reference}
      href={customerHref(customer.id)}
    />
  );
  return (
    <>
      <PageHeader title="Customers" />
      <Card className="gap-0 py-0">
        <div className="flex flex-col gap-3 p-4 md:px-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-[17px] font-semibold tracking-tight">
              All customers
            </h2>
            <p role="status" className="text-xs text-muted-foreground">
              {data &&
                `${data.totalCount} ${data.totalCount === 1 ? "record" : "records"}`}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 md:grid-cols-[minmax(0,1fr)_repeat(3,minmax(0,10.5rem))] md:gap-3">
            <SearchInput
              label="Search directory"
              placeholder="Name, ID, phone or email"
              className="max-md:col-span-3"
              value={search}
              onChange={(event) => change({ search: event.target.value })}
            />
            {filterFields.map(({ key, ...field }) => (
              <Filter
                key={key}
                {...field}
                value={filters[key]}
                onChange={(value) =>
                  change({ filters: { ...filters, [key]: value } })
                }
              />
            ))}
          </div>
        </div>
        <div
          className="border-t transition-opacity data-[updating=true]:opacity-60"
          data-updating={updating}
        >
          {error ? (
            <div className="p-5">
              <ErrorNotice error={error} onRetry={reload} />
            </div>
          ) : (
            <DataTable
              label="Customers"
              loading={!data}
              loadingLabel="Loading customers"
              loadingRows={pageSize}
              rows={data?.items ?? []}
              columns={[
                {
                  id: "customer",
                  header: "Customer",
                  skeleton: <IdentitySkeleton />,
                  cell: identity,
                },
                {
                  id: "contact",
                  header: "Contact",
                  cell: (item) => <ContactHint customer={item} />,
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
                  id: "work",
                  header: "Open work",
                  cell: (item) => item.openEngagements || "None",
                },
                {
                  id: "open",
                  header: <span className="sr-only">Open</span>,
                  align: "end",
                  cell: (item) => (
                    <ButtonLink
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Open ${item.displayName}`}
                      href={customerHref(item.id)}
                    >
                      <ChevronRight />
                    </ButtonLink>
                  ),
                },
              ]}
              renderCard={(item) => (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    {identity(item)}
                    <span className="text-right text-xs text-muted-foreground">
                      {accessModeLabels[item.accessMode]}
                      <span className="block">
                        {languageLabels[item.preferredLanguage]}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-end justify-between gap-3 pl-12">
                    <ContactHint customer={item} />
                    <span className="shrink-0 text-xs">
                      {item.openEngagements} open
                    </span>
                  </div>
                </div>
              )}
              empty={
                <EmptyState
                  icon={UserRoundSearch}
                  title="No matching customers"
                  description="Check the spelling, or try a customer ID or phone number."
                  action={
                    <Button
                      variant="outline"
                      onClick={() => change(emptyDirectory)}
                    >
                      Clear search
                    </Button>
                  }
                />
              }
            />
          )}
        </div>
        {!error && <Pager {...pager} />}
      </Card>
    </>
  );
}

// Part of the phone and email, to tell similar names apart.
function ContactHint({ customer }) {
  return (
    <div className="min-w-0 text-xs leading-relaxed text-muted-foreground">
      {customer.phoneHint ?? "No phone"}
      <span className="block wrap-anywhere">
        {customer.emailHint ?? "No email"}
      </span>
      {customer.contactRestricted && (
        <Badge variant="destructive" className="mt-1">
          Contact restricted
        </Badge>
      )}
    </div>
  );
}

function Filter({ label, any, options, value = ANY, onChange }) {
  const items = [{ value: ANY, label: any }, ...options];
  return (
    <Select
      items={items}
      value={value}
      onValueChange={(next) => onChange(next === ANY ? undefined : next)}
    >
      <SelectTrigger
        aria-label={label}
        className="w-full min-w-0 max-sm:px-2.5 max-sm:text-xs"
      >
        <SelectValue className="truncate" />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
