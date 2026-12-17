import { cn } from "cn";

// Hidden from screen readers. Wrap a group in LoadingRegion to announce it.
function Skeleton({ className, ...props }) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn(
        "rounded-md bg-muted motion-safe:skeleton-sheen",
        className,
      )}
      {...props}
    />
  );
}

export { Skeleton };
