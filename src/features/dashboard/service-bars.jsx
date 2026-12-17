import Link from "next/link";
import { workHref } from "@/features/staff-shell/navigation";
import { serviceTypes } from "@/lib/constants";
import { serviceLabels } from "@/lib/labels";
import styles from "./dashboard.module.css";

const percent = (count, total) =>
  total ? Math.round((100 * count) / total) : 0;

export function ServiceBars({ counts, total, onSelect }) {
  const Target = onSelect ? "button" : Link;
  const services = [...serviceTypes].sort((a, b) => counts[b] - counts[a]);
  const most = counts[services[0]];
  return (
    <section className={styles.services} aria-labelledby="service-chart">
      <h2 id="service-chart">
        {onSelect ? "Cases by service" : "Work by service type"}
      </h2>
      <p>
        {total} {onSelect ? "matching cases" : "open items including inquiries"}
      </p>
      <ul>
        {services.map((service) => {
          const count = counts[service];
          const share = `${percent(count, total)}%`;
          return (
            <li key={service}>
              <Target
                {...(onSelect
                  ? { type: "button", onClick: () => onSelect(service) }
                  : { href: workHref({ service }) })}
                aria-label={`${serviceLabels[service]}: ${count} ${onSelect ? "cases" : "open items"}, ${share}`}
              >
                <span>{serviceLabels[service]}</span>
                <i>
                  <i style={{ width: `${percent(count, most)}%` }} />
                </i>
                <b>{count}</b>
                <small>{share}</small>
              </Target>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
