import Link from "next/link";
import { ChevronRight } from "lucide-react";
import styles from "./customer-access.module.css";

// Pieces that the sections of the portal share.

export const Tile = ({ icon: Icon, kind }) => (
  <span aria-hidden="true" className={styles.tile} data-kind={kind}>
    <Icon />
  </span>
);

export const Empty = ({ icon: Icon, title, children }) => (
  <div className={styles.empty}>
    <Icon aria-hidden="true" />
    <h2>{title}</h2>
    <p>{children}</p>
  </div>
);

/*
 * One line of a list. With `href` or `onSelect` the whole line opens
 * something.
 */
export function Line({ icon, kind, title, detail, due, end, href, onSelect }) {
  const inside = (
    <>
      <Tile icon={icon} kind={kind} />
      <span className={styles.grow}>
        {title}
        {detail && <small>{detail}</small>}
        {due && <small className={styles.due}>{due}</small>}
      </span>
      {end}
      {(href || onSelect) && <ChevronRight aria-hidden="true" />}
    </>
  );
  return (
    <li>
      {href ? (
        <Link href={href} className={styles.line}>
          {inside}
        </Link>
      ) : onSelect ? (
        <button type="button" onClick={onSelect} className={styles.line}>
          {inside}
        </button>
      ) : (
        <div className={styles.line}>{inside}</div>
      )}
    </li>
  );
}
