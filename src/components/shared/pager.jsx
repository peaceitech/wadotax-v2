import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

// "1–7 of 29 items" with previous and next. Takes `pager` of usePagedList.
export function Pager({ data, onPrevious, onNext }) {
  if (!data?.totalCount) return null;
  const { first, items, totalCount } = data;
  return (
    <div className="flex min-h-[61px] items-center justify-between gap-3 border-t px-4 py-2 md:px-5">
      <p className="text-xs text-muted-foreground">
        {first}–{first + items.length - 1} of {totalCount} items
      </p>
      <div className="flex gap-2">
        {[
          ["Previous page", ChevronLeft, onPrevious],
          ["Next page", ChevronRight, onNext],
        ].map(([label, Icon, onClick]) => (
          <Button
            key={label}
            size="icon-sm"
            variant="outline"
            aria-label={label}
            disabled={!onClick}
            onClick={onClick ?? undefined}
          >
            <Icon />
          </Button>
        ))}
      </div>
    </div>
  );
}
