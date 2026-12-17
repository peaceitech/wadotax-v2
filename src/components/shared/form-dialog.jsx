"use client";

import { cn } from "cn";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const sizes = {
  small: "sm:max-w-[415px]",
  default: "sm:max-w-[510px]",
  large: "sm:max-w-[562px]",
};

// A centred form. The title stays in place while long content scrolls.
export function FormDialog({
  open,
  title,
  size = "default",
  onClose,
  children,
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        className={cn(
          "flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden rounded-2xl p-0 [&>[data-slot=dialog-close]]:top-3.5 [&>[data-slot=dialog-close]]:right-4",
          sizes[size],
        )}
      >
        <DialogHeader className="mx-4 shrink-0 border-b pt-5 pb-3 sm:mx-6">
          <DialogTitle className="text-[19px] font-semibold tracking-tight">
            {title}
          </DialogTitle>
        </DialogHeader>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-6 sm:px-6">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}
