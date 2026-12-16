import { cn } from "cn";

// A few choices with one on, such as a filter. options: [{ value, label }]
export function SegmentedControl({
  label,
  value,
  onChange,
  options,
  className,
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "inline-flex gap-0.5 rounded-[10px] border bg-soft p-[3px]",
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="min-h-[30px] rounded-[7px] px-2.5 text-xs font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm pointer-coarse:min-h-10"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
