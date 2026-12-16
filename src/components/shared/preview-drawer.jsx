"use client";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

// A brief look at one record without leaving the page. Forms belong in
// FormDialog or on a page of their own.
export function PreviewDrawer({ open, title, onClose, children }) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[420px]">
        <SheetHeader className="mx-5 border-b px-0 py-4 sm:mx-6">
          <SheetTitle className="text-xl font-semibold tracking-tight">
            {title}
          </SheetTitle>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-8 sm:px-6">
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}
