import Link from "next/link";
import { cn } from "cn";

function initials(name) {
  const words = name.trim().split(/\s+/);
  const picked = words.length > 1 ? [words[0], words.at(-1)] : words;
  return picked.map((word) => Array.from(word)[0] ?? "").join("");
}

const nameStyle =
  "relative block max-w-full rounded-sm text-left font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:after:absolute pointer-coarse:after:-inset-x-2 pointer-coarse:after:-top-2 pointer-coarse:after:-bottom-4";

// Initials, name and reference for a person or company. With `href` the name
// is a link to the record, and with `onSelect` a button that selects it.
export function Identity({ name, reference, href, onSelect, className }) {
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <span
        aria-hidden="true"
        className="grid size-9 shrink-0 place-items-center rounded-full bg-info-surface text-xs font-medium text-info uppercase"
      >
        {initials(name)}
      </span>
      <div className="min-w-0 leading-snug">
        {href ? (
          <Link href={href} className={nameStyle}>
            {name}
          </Link>
        ) : onSelect ? (
          <button type="button" onClick={onSelect} className={nameStyle}>
            {name}
          </button>
        ) : (
          <span className="block truncate font-medium">{name}</span>
        )}
        <span className="block text-xs text-muted-foreground">{reference}</span>
      </div>
    </div>
  );
}
