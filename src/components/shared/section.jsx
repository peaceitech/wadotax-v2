import { useId } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "cn";
import { ButtonLink } from "@/components/shared/button-link";
import { ErrorNotice } from "@/components/shared/error-notice";
import { IdentitySkeleton, LoadingRegion } from "@/components/shared/loading";
import { Button } from "@/components/ui/button";

// A titled card on a record page. `action` sits beside the title.
export function Section({ title, count, action, className, children }) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={cn(
        "min-w-0 rounded-[15px] border bg-card px-3.5 pb-2 text-[13px] min-[571px]:px-4 min-[1211px]:px-[23px]",
        className,
      )}
    >
      <div className="flex min-h-[54px] items-center justify-between gap-2 min-[811px]:min-h-[58px]">
        <h2
          id={id}
          className="text-[15px] font-semibold tracking-tight min-[571px]:text-base"
        >
          {title}
          {count !== undefined && (
            <>
              {" "}
              <span className="ml-1 rounded-md bg-soft px-1.5 py-0.5 align-[2px] text-xs font-medium text-muted-foreground">
                {count}
              </span>
            </>
          )}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

// A quiet button or link (href) for the title of a section.
export function SectionAction({ className, ...props }) {
  const Action = props.href ? ButtonLink : Button;
  return (
    <Action
      size="sm"
      variant="ghost"
      className={cn("-mr-2 px-2 text-xs text-info", className)}
      {...props}
    />
  );
}

// The states of a useRequest result, so that one failed section never hides
// the rest of the page. `children` receives the data.
export function Loaded({ request, label, children }) {
  const { data, error, reload } = request;
  if (error)
    return <ErrorNotice error={error} onRetry={reload} className="mb-3" />;
  if (!data)
    return (
      <LoadingRegion label={label} className="space-y-6 border-t py-4">
        <IdentitySkeleton />
        <IdentitySkeleton />
      </LoadingRegion>
    );
  return children(data);
}

const row = "flex w-full items-center gap-2.5 py-3 text-left min-[571px]:gap-3";

/*
 * One line of a list: icon, title, detail and something at the end. With
 * `href` or `onSelect` the whole line opens a record.
 */
export function Entry({
  icon: Icon,
  tone = "blue",
  title,
  detail,
  end,
  href,
  onSelect,
  endIcon: EndIcon = ChevronRight,
  action,
}) {
  const opens = Boolean(href || onSelect);
  const inside = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-[10px] max-[365px]:hidden min-[571px]:size-9",
          tone === "green"
            ? "bg-success-surface text-success"
            : "bg-info-surface/70 text-info",
        )}
      >
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1 font-medium wrap-anywhere">
        {title}
        {detail && (
          <span className="mt-0.5 block text-xs leading-relaxed font-normal text-muted-foreground">
            {detail}
          </span>
        )}
      </span>
      {end && (
        <span className={cn("shrink-0 text-xs", action && "max-sm:hidden")}>
          {end}
        </span>
      )}
      {opens && (
        <EndIcon
          aria-hidden="true"
          className={cn(
            "size-4 shrink-0 text-muted-foreground",
            action && "max-sm:hidden",
          )}
        />
      )}
    </>
  );
  const target = cn(
    row,
    "rounded-md transition-colors outline-none hover:bg-hover focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
  );
  return (
    <li
      className={cn(
        "border-t",
        action &&
          "flex items-center gap-1 [&>:first-child]:min-w-0 [&>:first-child]:flex-1",
      )}
    >
      {href ? (
        <Link href={href} className={target}>
          {inside}
        </Link>
      ) : onSelect ? (
        <button type="button" onClick={onSelect} className={target}>
          {inside}
        </button>
      ) : (
        <div className={row}>{inside}</div>
      )}
      {action && (
        <div className="flex flex-col items-end gap-1 py-2">
          <span className="sm:hidden">{end}</span>
          {action}
        </div>
      )}
    </li>
  );
}

export const EntryNote = ({ children }) => (
  <p className="border-t pt-3 pb-3 text-xs leading-relaxed text-muted-foreground">
    {children}
  </p>
);

// Label and value pairs. items: [[label, value, Icon?]]. Empty items are
// skipped.
export function Details({ items, className }) {
  return (
    <dl className={className}>
      {items.filter(Boolean).map(([label, value, Icon]) => (
        <div
          key={label}
          className="flex items-center gap-2.5 py-2 text-xs text-muted-foreground"
        >
          {Icon && <Icon aria-hidden="true" className="size-4 shrink-0" />}
          <dt className="shrink-0">{label}</dt>
          <dd className="ml-auto text-right text-[12.5px] wrap-anywhere text-foreground">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

// A short explanation with an icon. `tone`: "info" or "blocked".
export function Notice({ icon: Icon, tone = "info", className, children }) {
  return (
    <p
      role={tone === "blocked" ? "note" : undefined}
      className={cn(
        "flex gap-2.5 rounded-lg p-3 text-xs leading-relaxed",
        tone === "blocked"
          ? "bg-warning-surface text-warning"
          : "bg-info-surface/60 dark:bg-info-surface/40",
        className,
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}
