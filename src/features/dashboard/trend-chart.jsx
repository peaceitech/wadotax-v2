"use client";

import { useId, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { dashboardMetrics } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { toOptions, workViewLabels } from "@/lib/labels";
import { isFictional } from "@/services";
import { curve } from "./metrics";
import styles from "./dashboard.module.css";

const RANGES = [7, 14, 30];
const GRID_LINES = [0, 1, 2, 3, 4];
const WIDTH = 600;
const HEIGHT = 120;
const options = toOptions(dashboardMetrics, workViewLabels);
const clamp = (value, max) => Math.max(0, Math.min(max, value));

// trends: { [metric]: [{ date, value }] }, oldest first, at least 60 days.
export function TrendChart({ trends }) {
  const fillId = useId();
  const [view, setView] = useState(dashboardMetrics[0]);
  const [days, setDays] = useState(14);
  // The day under the pointer or chosen with the keyboard. null means none.
  const [picked, setPicked] = useState(null);

  const current = trends[view].slice(-days);
  const previous = trends[view].slice(-2 * days, -days);
  const last = days - 1;
  const focus = picked ?? last;

  const highest = Math.max(
    ...[...current, ...previous].map(({ value }) => value),
  );
  const top = Math.max(4, Math.ceil(highest / 4) * 4);
  const point = ({ value }, index) => [
    (WIDTH * index) / last,
    HEIGHT + 2 - (HEIGHT * value) / top,
  ];
  const line = curve(current.map(point));
  const left = `${(100 * focus) / last}%`;
  const dateLabels = GRID_LINES.concat(5, 6).map((index) =>
    Math.round((index * last) / 6),
  );

  function pickAt(event) {
    const { left: start, width } = event.currentTarget.getBoundingClientRect();
    setPicked(
      clamp(Math.round(((event.clientX - start) * last) / width), last),
    );
  }
  function onKeyDown(event) {
    const next = {
      ArrowLeft: focus - 1,
      ArrowDown: focus - 1,
      ArrowRight: focus + 1,
      ArrowUp: focus + 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setPicked(clamp(next, last));
  }

  return (
    <section className={styles.trend} aria-label="Trend">
      <div className={styles.cardHead}>
        <Select
          items={options}
          value={view}
          onValueChange={(next) => {
            setView(next);
            setPicked(null);
          }}
        >
          <SelectTrigger aria-label="Trend metric" className={styles.metric}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="start" alignItemWithTrigger={false}>
            {options.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div role="group" aria-label="Period" className={styles.ranges}>
          {RANGES.map((range) => (
            <button
              key={range}
              type="button"
              aria-label={`${range} days`}
              aria-pressed={days === range}
              onClick={() => {
                setDays(range);
                setPicked(null);
              }}
            >
              {range}D
            </button>
          ))}
        </div>
      </div>
      <p className={styles.key}>
        <span>Last {days} days</span>
        <span>Previous {days} days</span>
        {isFictional && <em>Sample history</em>}
      </p>

      <div
        className={styles.graph}
        role="slider"
        tabIndex={0}
        aria-label={`${workViewLabels[view]} by day`}
        aria-valuemin={1}
        aria-valuemax={days}
        aria-valuenow={focus + 1}
        aria-valuetext={`${formatDate(current[focus].date)}: ${current[focus].value}. ${formatDate(previous[focus].date)}: ${previous[focus].value}.`}
        onPointerDown={pickAt}
        onPointerMove={pickAt}
        onPointerLeave={() => setPicked(null)}
        onFocus={() => setPicked((day) => day ?? last)}
        onBlur={() => setPicked(null)}
        onKeyDown={onKeyDown}
      >
        {GRID_LINES.map((index) => (
          <div
            key={index}
            className={styles.tick}
            style={{ top: `${(2 + 30 * index) / 1.24}%` }}
          >
            <span>{top - (index * top) / 4}</span>
          </div>
        ))}
        <svg
          key={`${view} ${days}`}
          aria-hidden="true"
          viewBox={`0 0 ${WIDTH} ${HEIGHT + 4}`}
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={fillId} x2="0%" y2="100%">
              <stop stopColor="var(--chart-line)" stopOpacity=".19" />
              <stop
                offset="1"
                stopColor="var(--chart-line)"
                stopOpacity=".005"
              />
            </linearGradient>
          </defs>
          <path
            d={`${line} L${WIDTH},${HEIGHT + 2} L0,${HEIGHT + 2} Z`}
            fill={`url(#${fillId})`}
          />
          <path
            d={curve(previous.map(point))}
            fill="none"
            stroke="var(--chart-compare)"
            strokeWidth="2.1"
            strokeDasharray="5 5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={line}
            fill="none"
            stroke="var(--chart-line)"
            strokeWidth="2.5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <i
          className={styles.marker}
          style={{ left, top: `${point(current[focus], focus)[1] / 1.24}%` }}
        />
        {picked !== null && (
          <>
            <div className={styles.cursor} style={{ left }} />
            <div
              className={styles.tooltip}
              style={{ left, transform: `translateX(-${left})` }}
            >
              {[current[focus], previous[focus]].map(({ date, value }) => (
                <span key={date}>
                  {formatDate(date)}
                  <b>{value}</b>
                </span>
              ))}
            </div>
          </>
        )}
        {dateLabels.map((day, index) => (
          <small
            key={index}
            className={styles.date}
            data-optional={index % 2 === 1}
            style={{
              left: `${(100 * day) / last}%`,
              transform: `translateX(-${(100 * day) / last}%)`,
            }}
          >
            {formatDate(current[day].date)}
          </small>
        ))}
      </div>
    </section>
  );
}
