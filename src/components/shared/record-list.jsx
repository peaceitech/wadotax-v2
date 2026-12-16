import Link from "next/link";
import { ChevronRight } from "lucide-react";

const row =
  "flex min-h-16 w-full items-center gap-3 rounded-md px-2 py-2 text-left text-[13px] font-medium transition-colors outline-none hover:bg-hover focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset";

// Rows that open another record, as a link (href) or a button.
// items: [{ id, content, end?, href?, onSelect? }]
export function RecordList({ label, items }) {
  return (
    <ul aria-label={label} className="divide-y">
      {items.map(({ id, content, end, href, onSelect }) => {
        const inside = (
          <>
            <span className="min-w-0 flex-1 wrap-anywhere">{content}</span>
            {end}
            <ChevronRight
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
          </>
        );
        return (
          <li key={id}>
            {href ? (
              <Link href={href} onClick={onSelect} className={row}>
                {inside}
              </Link>
            ) : (
              <button type="button" onClick={onSelect} className={row}>
                {inside}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export const RecordDetail = ({ children }) => (
  <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
    {children}
  </span>
);
