import { cn } from "cn";

function initials(name) {
  const words = name.trim().split(/\s+/);
  const picked = words.length > 1 ? [words[0], words.at(-1)] : words;
  return picked.map((word) => Array.from(word)[0] ?? "").join("");
}

// Initials, name and reference for a person or company. With `onSelect` the
// name becomes a button that selects the record.
export function Identity({ name, reference, onSelect, className }) {
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <span
        aria-hidden="true"
        className="grid size-9 shrink-0 place-items-center rounded-full bg-info-surface text-xs font-medium text-info uppercase"
      >
        {initials(name)}
      </span>
      <div className="min-w-0 leading-snug">
        {onSelect ? (
          <button
            type="button"
            onClick={onSelect}
            className="relative block max-w-full rounded-sm text-left font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:after:absolute pointer-coarse:after:-inset-x-2 pointer-coarse:after:-top-2 pointer-coarse:after:-bottom-4"
          >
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
