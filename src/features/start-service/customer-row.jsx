import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { languageLabels, matchLabels } from "@/lib/labels";
import styles from "./start.module.css";

const initials = (name) => {
  const words = name.trim().split(/\s+/);
  return [words[0], words.length > 1 ? words.at(-1) : ""]
    .map((word) => Array.from(word)[0] ?? "")
    .join("");
};

// One customer to choose, with just enough to tell similar names apart.
export function CustomerRow({ customer, onSelect }) {
  const { matchedOn } = customer;
  const contact = customer.phoneHint ?? customer.emailHint ?? "No contact";
  return (
    <button
      type="button"
      className={styles.row}
      onClick={() => onSelect(customer)}
    >
      <span aria-hidden="true" className={styles.initials}>
        {initials(customer.displayName)}
      </span>
      <span className={styles.person}>
        {customer.displayName}
        <small>
          {customer.reference} · {languageLabels[customer.preferredLanguage]}
        </small>
        {/* Shown here or in its own column, depending on the width. */}
        <small className={styles.contact}>{contact}</small>
        {matchedOn && (
          <small>{matchedOn.map((key) => matchLabels[key]).join(", ")}</small>
        )}
        {customer.contactRestricted && (
          <Badge variant="destructive" className="mt-1">
            Contact restricted
          </Badge>
        )}
      </span>
      <small className={styles.contact}>{contact}</small>
      {!matchedOn && (
        <span className={styles.count}>{customer.openEngagements} open</span>
      )}
      <ChevronRight aria-hidden="true" />
    </button>
  );
}
