"use client";

import {
  BriefcaseBusiness,
  ClipboardList,
  Download,
  FolderClock,
  Wallet,
  ArrowUpRight,
} from "lucide-react";
import { cn } from "cn";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { SelectField } from "@/components/shared/field";
import { Identity } from "@/components/shared/identity";
import { Pager } from "@/components/shared/pager";
import { Loaded, Section, SectionAction } from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AccessDonut } from "@/features/dashboard/access-donut";
import { ServiceBars } from "@/features/dashboard/service-bars";
import styles from "@/features/dashboard/dashboard.module.css";
import { PracticeAccess } from "@/features/practice/practice-access";
import { engagementHref } from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { StatusBadge } from "@/features/work-queue/status-badge";
import { useListState } from "@/hooks/use-list-state";
import { usePagedList } from "@/hooks/use-paged-list";
import { usePreferences } from "@/hooks/use-preferences";
import { useSave } from "@/hooks/use-save";
import { accessModes, serviceTypes } from "@/lib/constants";
import {
  accessModeLabels,
  reportLabels,
  serviceLabels,
  toOptions,
} from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { reports } from "@/services";

const title = "Practice reports";
const initial = {
  period: "30",
  service: "all",
  accessMode: "all",
  view: "all",
  pages: null,
};
const metrics = {
  all: BriefcaseBusiness,
  open: ClipboardList,
  waiting: FolderClock,
  collected: Wallet,
};
const periods = [
  { value: "30", label: "Last 30 days" },
  { value: "7", label: "Last 7 days" },
  { value: "all", label: "All dates" },
];

export function ReportsPage() {
  return (
    <PracticeAccess title={title} permission="reports.view">
      <Report />
    </PracticeAccess>
  );
}

function Report() {
  const { revision, notify } = useStaff();
  const [{ pageSize }] = usePreferences();
  const [{ pages, period, service, accessMode, view }, change] = useListState(
    "reports",
    initial,
  );
  const filters = {
    period: period === "all" ? period : Number(period),
    view,
    ...(service !== "all" && { service }),
    ...(accessMode !== "all" && { accessMode }),
  };
  const request = usePagedList(
    reports.list,
    { ...filters, limit: pageSize },
    { pages, setPages: (pages) => change({ pages }), revision },
  );
  const { data, updating, pager } = request;
  const { saving, save, error } = useSave();
  const set = (values) => change({ ...values, pages: null });
  const reset = () => change(initial);

  async function download() {
    const result = await save((options) => reports.exportCsv(filters, options));
    if (!result) return;
    const url = URL.createObjectURL(
      new Blob([result.csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "practice-cases.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify("Exported " + result.count + " rows");
  }
  return (
    <>
      <PageHeader
        title={title}
        detail={
          data
            ? "Opened through " + data.through + " · " + data.zone
            : "Case opening dates · Sample CAD"
        }
        start={false}
        back={null}
      >
        <Button
          className="max-sm:px-2 max-sm:text-xs"
          loading={saving}
          disabled={!data?.totalCount || updating || !!request.error}
          onClick={download}
        >
          <Download data-icon="inline-start" />
          Export {data?.totalCount ?? 0}{" "}
          {data?.totalCount === 1 ? "row" : "rows"}
        </Button>
      </PageHeader>
      <div className="space-y-4">
        <div className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap [&>div]:sm:min-w-40">
          <SelectField
            label="Date range"
            options={periods}
            value={period}
            onChange={(period) => set({ period })}
          />
          <SelectField
            label="Service"
            options={[
              { value: "all", label: "All services" },
              ...toOptions(serviceTypes, serviceLabels),
            ]}
            value={service}
            onChange={(service) => set({ service })}
          />
          <SelectField
            label="Access mode"
            options={[
              { value: "all", label: "All access modes" },
              ...toOptions(accessModes, accessModeLabels),
            ]}
            value={accessMode}
            onChange={(accessMode) => set({ accessMode })}
          />
          <Button variant="ghost" onClick={reset}>
            Reset
          </Button>
        </div>
        {error && <ErrorNotice error={error} />}
        <Loaded request={request} label="Loading report">
          {({ summary, totalCount, byService, byAccess, items }) => (
            <div className="space-y-4" aria-busy={updating}>
              <div
                className="grid grid-cols-2 gap-3 lg:grid-cols-4"
                role="group"
                aria-label="Report views"
              >
                {Object.entries(metrics).map(([key, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={view === key}
                    onClick={() => set({ view: key })}
                    className="rounded-[15px] border bg-card p-3 text-start outline-none hover:border-info focus-visible:ring-3 focus-visible:ring-ring aria-pressed:border-brand-navy aria-pressed:bg-brand-navy aria-pressed:text-brand-white sm:p-5 dark:aria-pressed:border-info"
                  >
                    <span className="flex items-center gap-2 text-xs sm:text-[13px]">
                      <Icon className="size-4 shrink-0" />
                      {reportLabels[key]}
                      <ArrowUpRight className="ms-auto size-4 max-sm:hidden" />
                    </span>
                    <strong className="mt-2 block text-lg font-semibold tracking-tight tabular-nums sm:text-2xl">
                      {key === "collected"
                        ? formatMoney(summary[key])
                        : summary[key]}
                    </strong>
                  </button>
                ))}
              </div>
              <div className={cn(styles.charts, styles.reportCharts)}>
                <ServiceBars
                  counts={byService}
                  total={totalCount}
                  onSelect={(service) => set({ service })}
                />
                <AccessDonut
                  counts={byAccess}
                  total={totalCount}
                  onSelect={(accessMode) => set({ accessMode })}
                />
              </div>
              <Section
                title={reportLabels[view]}
                count={totalCount}
                action={
                  <div className="flex flex-wrap justify-end gap-x-3">
                    {["intake", "restricted"].map((key) => (
                      <SectionAction
                        key={key}
                        aria-pressed={view === key}
                        className="aria-pressed:bg-info-surface"
                        onClick={() =>
                          set({ view: view === key ? "all" : key })
                        }
                      >
                        {reportLabels[key]}
                      </SectionAction>
                    ))}
                  </div>
                }
              >
                <DataTable
                  label="Matching cases"
                  rows={items}
                  columns={columns}
                  renderCard={(row) => (
                    <div className="space-y-3">
                      {who(row)}
                      <div className="flex items-center justify-between gap-2">
                        {what(row)}
                        {stage(row)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Collected · {formatMoney(row.collectedCents)}
                      </div>
                    </div>
                  )}
                  empty={
                    <EmptyState
                      title="No matching cases"
                      action={
                        <Button variant="outline" onClick={reset}>
                          Clear filters
                        </Button>
                      }
                    />
                  }
                />
                <Pager {...pager} />
              </Section>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Sample CAD amounts include all payments allocated to issued
                invoices on these cases. Waiting includes missing files and
                cases awaiting a reply.
              </p>
            </div>
          )}
        </Loaded>
      </div>
    </>
  );
}
const who = (row) => (
  <Identity
    name={row.displayName}
    href={engagementHref(row.id)}
    reference={row.reference + " · " + row.openedOn}
  />
);
const what = (row) => (
  <div>
    {serviceLabels[row.service]}
    <div className="text-xs text-muted-foreground">
      {accessModeLabels[row.accessMode]}
    </div>
  </div>
);
const stage = (row) =>
  row.status === "completed" ? (
    <Badge variant="success">Completed</Badge>
  ) : (
    <StatusBadge status={row.status} />
  );
const columns = [
  { id: "case", header: "Case · Opened", cell: who },
  { id: "service", header: "Service · Access", cell: what },
  { id: "status", header: "Status", cell: stage },
  {
    id: "collected",
    header: "Collected (CAD)",
    align: "end",
    cell: (row) => formatMoney(row.collectedCents),
  },
];
