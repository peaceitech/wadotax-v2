"use client";

import { useState } from "react";
import { CalendarDays, FileText, Info, TriangleAlert } from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { FormDialog } from "@/components/shared/form-dialog";
import { Pager } from "@/components/shared/pager";
import { PreviewDrawer } from "@/components/shared/preview-drawer";
import {
  Details,
  Entry,
  Notice,
  Section,
  SectionAction,
} from "@/components/shared/section";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";

const files = ["Sample T4 slip", "Sample rent receipt", "Sample expense list"];

// The building blocks of Customer 360 and the case page.
export function RecordDemo() {
  const [view, setView] = useState("all");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(null);
  const close = () => setOpen(null);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Section
        title="Sample files"
        count={files.length}
        action={
          <SectionAction onClick={() => setOpen("form")}>
            Open form dialog
          </SectionAction>
        }
      >
        <ul>
          <Entry
            icon={FileText}
            title={files[page]}
            detail="Opens a preview drawer"
            end={<Badge variant="success">Received</Badge>}
            onSelect={() => setOpen("preview")}
          />
        </ul>
        <Pager
          data={{ first: page + 1, items: [files[page]], totalCount: 3 }}
          onPrevious={page > 0 ? () => setPage(page - 1) : null}
          onNext={page < 2 ? () => setPage(page + 1) : null}
        />
      </Section>

      <div className="space-y-4">
        <SegmentedControl
          label="Sample filter"
          value={view}
          onChange={setView}
          options={[
            { value: "all", label: "All" },
            { value: "open", label: "Open" },
            { value: "closed", label: "Closed" },
          ]}
        />
        <Notice icon={Info}>A short explanation beside an action.</Notice>
        <Notice icon={TriangleAlert} tone="blocked">
          Why an action is not available.
        </Notice>
        <div className="flex flex-wrap gap-3">
          <Popover>
            <PopoverTrigger render={<Button variant="outline" />}>
              <CalendarDays data-icon="inline-start" />
              Open popover
            </PopoverTrigger>
            <PopoverContent>
              <PopoverTitle>Short task</PopoverTitle>
              <p className="mt-2 text-muted-foreground">
                Stays beside the button that opened it.
              </p>
            </PopoverContent>
          </Popover>
          <ButtonLink href="/staff/customers" variant="outline">
            Button link
          </ButtonLink>
        </div>
      </div>

      <FormDialog open={open === "form"} title="Sample form" onClose={close}>
        <p className="mb-5 text-sm text-muted-foreground">
          A centred form. Long content scrolls under the title.
        </p>
        <Button onClick={close}>Close</Button>
      </FormDialog>
      <PreviewDrawer
        open={open === "preview"}
        title={files[page]}
        onClose={close}
      >
        <Details
          items={[
            ["Type", "Sample"],
            ["Status", "Received"],
          ]}
        />
      </PreviewDrawer>
    </div>
  );
}
