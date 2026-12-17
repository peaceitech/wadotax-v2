import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import styles from "./sortable.module.css";

// Ascending, then descending, then back to the list's own order.
const nextOrder = (order, sort) =>
  order?.sort !== sort
    ? { sort, direction: "asc" }
    : order.direction === "asc"
      ? { sort, direction: "desc" }
      : null;

/*
 * A DataTable column with a sort button as its heading. `order` is
 * { sort, direction } or null, and `usual` names the order without one.
 */
export function sortableColumn({
  id,
  label,
  order,
  onOrder,
  usual = "usual order",
  ...column
}) {
  const direction = order?.sort === id ? order.direction : null;
  const Icon = { asc: ArrowUp, desc: ArrowDown }[direction] ?? ArrowUpDown;
  return {
    id,
    header: (
      <button
        type="button"
        className={styles.sort}
        data-active={Boolean(direction)}
        title={
          { asc: "Sort descending", desc: `Return to ${usual}` }[direction] ??
          "Sort ascending"
        }
        onClick={() => onOrder(nextOrder(order, id))}
      >
        {label}
        <Icon aria-hidden="true" />
      </button>
    ),
    sorted: { asc: "ascending", desc: "descending" }[direction] ?? "none",
    ...column,
  };
}
