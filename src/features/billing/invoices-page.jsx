"use client";

import Link from "next/link";
import {
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Download,
  Plus,
  ReceiptText,
  Wallet,
} from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { Pager } from "@/components/shared/pager";
import { SearchInput } from "@/components/shared/search-input";
import { sortableColumn } from "@/components/shared/sortable";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  customerHref,
  invoiceHref,
  newInvoiceHref,
} from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useDebounced } from "@/hooks/use-debounced";
import { useListState } from "@/hooks/use-list-state";
import { usePagedList } from "@/hooks/use-paged-list";
import { useRequest } from "@/hooks/use-request";
import { invoiceFilters } from "@/lib/constants";
import { getToday } from "@/lib/dates";
import {
  invoiceFilterLabels,
  invoiceStatusLabels,
  toOptions,
} from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { invoices } from "@/services";
import { BillingError, describeWork, formatDay, InvoiceBadge } from "./parts";
import styles from "./billing.module.css";

// Sorting on phones, where the table headings are not shown.
const orders = [
  ["number desc", "Newest first"],
  ["due asc", "Due date"],
  ["balance desc", "Largest balance"],
  ["customer asc", "Customer"],
].map(([value, label]) => ({ value, label }));
const rowOptions = [5, 10, 20].map((value) => ({
  value,
  label: String(value),
}));

export function InvoicesPage() {
  const { revision, can } = useStaff();
  const summary = useRequest(
    (signal) => invoices.getSummary({}, { signal }),
    revision,
    { keepPrevious: true },
  );
  const [{ search, status, order, rows, pages }, change] = useListState(
    "invoices",
    { search: "", status: "all", order: null, rows: 10, pages: null },
  );
  const term = useDebounced(search.trim());
  const { data, error, reload, updating, pager } = usePagedList(
    invoices.list,
    { search: term, status, ...order, limit: rows },
    { pages, setPages: (next) => change({ pages: next }), revision },
  );
  const sortable = (id, label, column) =>
    sortableColumn({
      id,
      label,
      order,
      onOrder: (next) => change({ order: next }),
      usual: "newest first",
      ...column,
    });
  const open = (item) => (
    <Link href={invoiceHref(item.id)} className={styles.number}>
      <ReceiptText aria-hidden="true" />
      {item.reference}
    </Link>
  );
  const customer = (item) => (
    <div className={styles.customer}>
      <Link href={customerHref(item.customer.id)}>
        {item.customer.displayName}
      </Link>
      <small>{describeWork(item.engagement)}</small>
    </div>
  );
  const due = ({ dueOn, status }) => (
    <span className={status === "overdue" ? "text-destructive" : undefined}>
      {formatDay(dueOn)}
    </span>
  );
  const balance = (item) =>
    item.status === "draft" ? "—" : formatMoney(item.balanceCents);
  const save = (item) => (
    <Button
      size="icon-sm"
      variant="ghost"
      aria-label={`Download a summary of ${item.reference}`}
      onClick={() => downloadSummary(item)}
    >
      <Download />
    </Button>
  );
  const columns = [
    sortable("number", "Invoice", { cell: open }),
    sortable("customer", "Customer", { cell: customer }),
    sortable("status", "Status", {
      cell: (item) => <InvoiceBadge status={item.status} />,
    }),
    sortable("due", "Due date", { cell: due }),
    sortable("total", "Total", {
      align: "end",
      cell: (item) => formatMoney(item.totalCents),
    }),
    sortable("balance", "Balance", {
      align: "end",
      cell: (item) => <b className="font-semibold">{balance(item)}</b>,
    }),
    {
      id: "open",
      header: <span className="sr-only">Actions</span>,
      align: "end",
      cell: (item) => (
        <span className="inline-flex items-center gap-1">
          {save(item)}
          <Link
            href={invoiceHref(item.id)}
            aria-label={`Open ${item.reference}`}
            className={styles.open}
          >
            <ChevronRight aria-hidden="true" />
          </Link>
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Invoices & payments"
        detail={`All amounts in CAD · ${formatDay(getToday())}`}
        back={null}
        start={false}
      >
        {can("billing.manage") && (
          <ButtonLink href={newInvoiceHref()}>
            <Plus data-icon="inline-start" />
            New invoice
          </ButtonLink>
        )}
      </PageHeader>
      {error ? (
        <BillingError error={error} onRetry={reload} />
      ) : (
        <>
          <Figures summary={summary.data} />
          <section aria-labelledby="invoices" className={styles.panel}>
            <div className={styles.tools}>
              <h2 id="invoices">
                Invoices
                {data && (
                  <span
                    role="status"
                    aria-label={`${data.totalCount} invoices`}
                  >
                    {data.totalCount}
                  </span>
                )}
              </h2>
              <SearchInput
                label="Search invoices"
                placeholder="Search invoices"
                className={styles.search}
                value={search}
                onChange={(event) => change({ search: event.target.value })}
              />
              <Choice
                label="Status"
                value={status}
                onChange={(next) => change({ status: next })}
                options={toOptions(invoiceFilters, invoiceFilterLabels)}
                className="min-[768px]:w-40"
              />
              <Choice
                label="Sort"
                value={
                  order ? `${order.sort} ${order.direction}` : orders[0].value
                }
                onChange={(next) => {
                  const [sort, direction] = next.split(" ");
                  change({ order: { sort, direction } });
                }}
                options={orders}
                className="md:hidden"
              />
            </div>
            <div className={styles.list} data-updating={updating}>
              <DataTable
                label="Invoices"
                columns={columns}
                rows={data?.items ?? []}
                loading={!data}
                loadingLabel="Loading invoices"
                loadingRows={rows}
                renderCard={(item) => (
                  <div className={styles.card}>
                    {open(item)}
                    <InvoiceBadge status={item.status} />
                    {customer(item)}
                    <p>
                      <small>
                        {item.dueOn ? <>Due {due(item)}</> : "No due date"}
                      </small>
                      <span>
                        <small>
                          {item.status === "draft" ? "Draft total" : "Balance"}
                        </small>
                        <b>
                          {item.status === "draft"
                            ? formatMoney(item.totalCents)
                            : balance(item)}
                        </b>
                      </span>
                      {save(item)}
                    </p>
                  </div>
                )}
                empty={
                  <EmptyState
                    icon={ReceiptText}
                    title="No invoices match"
                    description="Try another name, number or status."
                  />
                }
              />
            </div>
            <div className={styles.foot}>
              <Pager {...pager} />
              <Choice
                label="Rows"
                value={rows}
                onChange={(next) => change({ rows: next })}
                options={rowOptions}
                visible
              />
            </div>
          </section>
        </>
      )}
    </>
  );
}

// A small select inside a toolbar. `visible` shows its label beside it.
const Choice = ({ label, value, onChange, options, className, visible }) => (
  <div className={className}>
    {visible && (
      <span
        aria-hidden="true"
        className="mr-2 text-xs text-muted-foreground max-[480px]:hidden"
      >
        {label}
      </span>
    )}
    <Select items={options} value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className={visible ? "w-18" : "w-full"}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  </div>
);

const figures = [
  ["invoicedCents", "Total invoiced", ReceiptText],
  ["receivedCents", "Payments received", Wallet],
  ["outstandingCents", "Outstanding", Clock3],
  ["overdueCents", "Overdue", CircleDollarSign],
];
function Figures({ summary }) {
  return (
    <dl aria-label="Billing summary" className={styles.figures}>
      {figures.map(([key, label, Icon]) => (
        <div key={key} data-figure={key}>
          <dt>
            <i aria-hidden="true">
              <Icon />
            </i>
            {label}
          </dt>
          <dd>
            {summary ? (
              formatMoney(summary[key])
            ) : (
              <Skeleton className="h-8 w-28" />
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

// A plain text summary, made in the browser from what is on screen.
function downloadSummary(item) {
  const text = [
    `WadoTax Services · ${item.reference}`,
    "Fictional invoice for a demonstration",
    "",
    `Customer: ${item.billTo.name} (${item.billTo.reference})`,
    `Service: ${describeWork(item.engagement)}`,
    `Status: ${invoiceStatusLabels[item.status]}`,
    `Issued: ${item.issuedOn ?? "Not issued"}`,
    `Due: ${item.dueOn ?? "Not set"}`,
    "",
    ...item.lines.map(
      (line) =>
        `${line.description}: ${line.quantity} x ${formatMoney(line.unitCents)} = ${formatMoney(line.amountCents)}`,
    ),
    "",
    `Subtotal: ${formatMoney(item.subtotalCents)}`,
    `Sample tax: ${formatMoney(item.taxCents)}`,
    `Total (CAD): ${formatMoney(item.totalCents)}`,
    `Payments: ${formatMoney(item.paidCents)}`,
    item.status !== "draft" && `Balance due: ${formatMoney(item.balanceCents)}`,
  ]
    .filter((line) => line !== false)
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${item.reference}.txt`;
  link.click();
  URL.revokeObjectURL(url);
}
