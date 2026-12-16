"use client";

import { useState } from "react";
import { Settings2 } from "lucide-react";
import { cn } from "cn";
import { ErrorNotice } from "@/components/shared/error-notice";
import { LoadingRegion } from "@/components/shared/loading";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { WorkQueue } from "@/features/work-queue/work-queue";
import { usePreferences } from "@/hooks/use-preferences";
import { useRequest } from "@/hooks/use-request";
import { dashboard } from "@/services";
import { AccessDonut } from "./access-donut";
import { Customize } from "./customize";
import { ServiceBars } from "./service-bars";
import { StatCard, StatCardSkeleton } from "./stat-card";
import { TrendChart } from "./trend-chart";
import styles from "./dashboard.module.css";

export function DashboardPage() {
  const { summary, revision, notify } = useStaff();
  const [{ layout }, setPreferences] = usePreferences();
  const [editing, setEditing] = useState(false);
  const trends = useRequest(
    (signal) => dashboard.getTrends({}, { signal }),
    revision,
    { keepPrevious: true },
  );

  if (editing)
    return (
      <>
        <PageHeader title="Dashboard" back={false} />
        <Customize
          layout={layout}
          onCancel={() => setEditing(false)}
          onSave={(next) => {
            const stored = setPreferences({ layout: next });
            setEditing(false);
            notify(
              stored
                ? "Layout saved in this browser"
                : "Layout changed until you refresh",
            );
          }}
        />
      </>
    );

  const sections = {
    summary: (
      <Summary
        key="summary"
        metrics={layout.metrics}
        summary={summary}
        trends={trends}
      />
    ),
    charts: layout.showCharts && (
      <Charts
        key="charts"
        accessFirst={layout.accessFirst}
        summary={summary}
        trends={trends}
      />
    ),
    queue: (
      <div key="queue" data-section="queue" className="min-w-0">
        <WorkQueue title="Work queue" />
      </div>
    ),
  };

  return (
    <>
      <PageHeader title="Dashboard" back={false}>
        <Button
          variant="outline"
          aria-label="Customize"
          className="max-md:w-10 max-md:px-0 max-md:pointer-coarse:w-11"
          onClick={() => setEditing(true)}
        >
          <Settings2 />
          <span className="max-md:hidden">Customize</span>
        </Button>
      </PageHeader>
      <div className={cn(styles.sections, layout.arranged && styles.arranged)}>
        {layout.sections.map((section) => sections[section])}
      </div>
    </>
  );
}

function Summary({ metrics, summary, trends }) {
  if (summary.error)
    return <ErrorNotice error={summary.error} onRetry={summary.reload} />;
  if (!summary.data)
    return (
      <LoadingRegion label="Loading summary" className={styles.summary}>
        {metrics.map((view) => (
          <StatCardSkeleton key={view} />
        ))}
      </LoadingRegion>
    );
  return (
    <section aria-label="Summary" className={styles.summary}>
      {metrics.map((view) => (
        <StatCard
          key={view}
          view={view}
          metric={summary.data.metrics[view]}
          trend={trends.data?.metrics[view]}
        />
      ))}
    </section>
  );
}

function Charts({ accessFirst, summary, trends }) {
  const { data } = summary;
  // The summary explains its own failure above, so it is not repeated here.
  return (
    <div
      data-section="charts"
      className={cn(styles.charts, accessFirst && styles.accessFirst)}
    >
      {trends.error ? (
        <div className={styles.trend}>
          <ErrorNotice error={trends.error} onRetry={trends.reload} />
        </div>
      ) : trends.data ? (
        <TrendChart trends={trends.data.metrics} />
      ) : (
        <ChartSkeleton label="Loading trend" className={styles.trend} />
      )}
      {data ? (
        <>
          <ServiceBars counts={data.byService} total={data.views.all} />
          <AccessDonut counts={data.byAccessMode} total={data.views.all} />
        </>
      ) : (
        !summary.error && (
          <>
            <ChartSkeleton label="Loading services" />
            <ChartSkeleton label="Loading access" className={styles.access} />
          </>
        )
      )}
    </div>
  );
}

function ChartSkeleton({ label, className = styles.services }) {
  return (
    <LoadingRegion label={label} className={className}>
      <Skeleton className="h-4 w-40 max-w-full" />
      <Skeleton className="mt-3 h-3 w-28" />
      <Skeleton className="mt-6 h-36 w-full" />
    </LoadingRegion>
  );
}
