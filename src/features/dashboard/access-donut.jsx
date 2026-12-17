"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { workHref } from "@/features/staff-shell/navigation";
import { accessModes } from "@/lib/constants";
import { accessModeLabels } from "@/lib/labels";
import styles from "./dashboard.module.css";

const GAP = 1.2;
const color = (index) => `var(--chart-${index + 1})`;

// The ring is a shortcut for the pointer. The links beside it carry the same
// numbers for everyone.
export function AccessDonut({ counts, total, onSelect }) {
  const router = useRouter();
  const Target = onSelect ? "button" : Link;
  const [active, setActive] = useState(null);
  const shares = accessModes.map((mode) =>
    total ? (100 * counts[mode]) / total : 0,
  );
  const shown = active ?? 0;
  const highlight = (index) => ({
    onPointerEnter: () => setActive(index),
    onPointerLeave: () => setActive(null),
  });
  return (
    <section className={styles.access} aria-labelledby="access-chart">
      <h2 id="access-chart">
        {onSelect ? "Customer access" : "Service access"}
      </h2>
      <p>
        {total} {onSelect ? "matching cases" : "open items across all channels"}
      </p>
      <div className={styles.distribution}>
        <div className={styles.donut} aria-hidden="true">
          <svg viewBox="0 0 120 120">
            {accessModes.map((mode, index) => (
              <circle
                key={mode}
                cx="60"
                cy="60"
                r="49"
                fill="none"
                pathLength="100"
                stroke={color(index)}
                strokeWidth={active === index ? 17 : 13}
                strokeDasharray={`${Math.max(0, shares[index] - GAP)} 100`}
                strokeDashoffset={
                  -shares.slice(0, index).reduce((sum, share) => sum + share, 0)
                }
                transform="rotate(-90 60 60)"
                onClick={() =>
                  onSelect
                    ? onSelect(mode)
                    : router.push(workHref({ accessMode: mode }))
                }
                {...highlight(index)}
              />
            ))}
          </svg>
          <div>
            {onSelect && active === null ? (
              <>
                <strong>{total}</strong>
                <small>cases</small>
              </>
            ) : (
              <>
                <strong>{Math.round(shares[shown])}%</strong>
                <small>{accessModeLabels[accessModes[shown]]}</small>
              </>
            )}
          </div>
        </div>
        <ul className={styles.legend}>
          {accessModes.map((mode, index) => (
            <li key={mode}>
              <Target
                {...(onSelect
                  ? { type: "button", onClick: () => onSelect(mode) }
                  : { href: workHref({ accessMode: mode }) })}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
                {...highlight(index)}
              >
                <i style={{ background: color(index) }} />
                {accessModeLabels[mode]}
                <b>{counts[mode]}</b>
              </Target>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
