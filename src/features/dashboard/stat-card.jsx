import { useId } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { workHref } from "@/features/staff-shell/navigation";
import { curve, getMetric } from "./metrics";
import styles from "./dashboard.module.css";

const SPARK_DAYS = 14;

export function StatCard({ view, metric, trend }) {
  const { label, icon: Icon, color, note } = getMetric(view);
  return (
    <Link
      href={workHref({ view })}
      className={styles.stat}
      data-metric={view}
      style={{ "--hue": color }}
    >
      <span className={styles.statTitle}>
        <Icon aria-hidden="true" />
        {label}
        <ArrowUpRight aria-hidden="true" />
      </span>
      <strong>{metric.count}</strong>
      <small>{note(metric)}</small>
      {trend && <Sparkline values={trend.slice(-SPARK_DAYS)} />}
    </Link>
  );
}

export function StatCardSkeleton() {
  return (
    <div className={styles.stat}>
      <Skeleton className="h-4 w-32 max-w-full" />
      <Skeleton className="mt-4 h-7 w-12" />
      <Skeleton className="mt-3 h-3 w-24 max-w-full" />
    </div>
  );
}

// Decoration only. The trend chart shows the same values with a scale.
function Sparkline({ values }) {
  const id = useId();
  const counts = values.map(({ value }) => value);
  const top = Math.max(...counts) + 0.5;
  const bottom = Math.min(...counts) - 0.5;
  const line = curve(
    counts.map((value, index) => [
      (index * 100) / (counts.length - 1),
      32 - (28 * (value - bottom)) / (top - bottom),
    ]),
  );
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 36"
      preserveAspectRatio="none"
      className={styles.spark}
    >
      <defs>
        <linearGradient id={id} x2="0%" y2="100%">
          <stop stopColor="currentColor" stopOpacity=".2" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
        </linearGradient>
      </defs>
      <path d={`${line} L100,36 L0,36 Z`} fill={`url(#${id})`} />
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
