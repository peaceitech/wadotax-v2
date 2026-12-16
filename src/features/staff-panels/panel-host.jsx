"use client";

import { useState } from "react";
import { cn } from "cn";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ProfilePanel } from "@/features/profile/profile-panel";
import { useStaff } from "@/features/staff-shell/staff-context";
import { AlertsPanel } from "./alerts-panel";
import { CustomerPanel } from "./customer-panel";
import { CustomerPicker } from "./customer-picker";
import { EngagementPanel } from "./engagement-panel";
import { HelpPanel } from "./help-panel";
import { StartPanel } from "./start-panel";

// Panels open with openPanel({ kind, ...values }) from any staff screen.
const panels = {
  "find-customer": { title: "Find a customer", Content: CustomerPicker },
  "choose-customer": { title: "Choose customer", Content: CustomerPicker },
  customer: { title: "Customer", Content: CustomerPanel },
  engagement: { title: "Engagement", Content: EngagementPanel },
  start: { title: "New engagement", Content: StartPanel },
  alerts: { title: "Priority alerts", Content: AlertsPanel },
  profile: { title: "Profile settings", Content: ProfilePanel, wide: true },
  help: { title: "Help & shortcuts", Content: HelpPanel },
};

export function PanelHost({ panel }) {
  const { closePanel } = useStaff();
  // The last panel stays in place while it slides out.
  const [shown, setShown] = useState(panel);
  if (panel && panel !== shown) setShown(panel);

  const { title, Content, wide } = panels[shown?.kind] ?? {};
  return (
    <Sheet
      open={Boolean(panel)}
      onOpenChange={(open) => {
        if (!open) closePanel();
      }}
    >
      <SheetContent
        className={cn(
          "gap-0 data-[side=right]:w-full",
          wide
            ? "data-[side=right]:sm:max-w-[482px]"
            : "data-[side=right]:sm:max-w-[465px]",
        )}
      >
        <SheetHeader className="mx-5 border-b px-0 py-4 sm:mx-6">
          <SheetTitle className="text-xl font-semibold tracking-tight">
            {shown?.title ?? title}
          </SheetTitle>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-8 sm:px-6">
          {Content && <Content key={JSON.stringify(shown)} {...shown} />}
        </div>
      </SheetContent>
    </Sheet>
  );
}
