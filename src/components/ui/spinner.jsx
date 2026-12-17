import { LoaderCircle } from "lucide-react";
import { cn } from "cn";

// Decorative. Announce loading with text or aria-busy on the parent.
function Spinner({ className, ...props }) {
  return (
    <LoaderCircle
      data-slot="spinner"
      aria-hidden="true"
      className={cn("size-4 motion-safe:animate-spin", className)}
      {...props}
    />
  );
}

export { Spinner };
