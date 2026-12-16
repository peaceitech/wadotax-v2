import { Search } from "lucide-react";
import { cn } from "cn";
import { Input } from "@/components/ui/input";

// `label` is required: it names the field for screen readers.
export function SearchInput({ label, className, ...props }) {
  return (
    <div className={cn("relative", className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label={label}
        autoComplete="off"
        className="pl-9 [&::-webkit-search-cancel-button]:cursor-pointer [&::-webkit-search-cancel-button]:grayscale"
        {...props}
      />
    </div>
  );
}
