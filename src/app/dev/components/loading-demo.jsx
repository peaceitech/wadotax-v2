"use client";

import { useEffect, useRef, useState } from "react";
import { Save } from "lucide-react";
import { DataTable } from "@/components/shared/data-table";
import {
  CardSkeleton,
  FormSkeleton,
  IdentitySkeleton,
} from "@/components/shared/loading";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const columns = [
  { id: "customer", header: "Customer", skeleton: <IdentitySkeleton /> },
  { id: "service", header: "Service" },
  { id: "status", header: "Status" },
  { id: "next", header: "Next action", align: "end" },
];

export function SaveButtonDemo() {
  const [state, setState] = useState("idle");
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  function save() {
    setState("saving");
    timer.current = setTimeout(() => setState("saved"), 1500);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button loading={state === "saving"} onClick={save}>
        <Save data-icon="inline-start" />
        {state === "saving" ? "Saving…" : "Save changes"}
      </Button>
      <p role="status" className="text-sm text-muted-foreground">
        {state === "saved" ? "Sample saved. Nothing was stored." : ""}
      </p>
    </div>
  );
}

export function LoadingDemo() {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="min-w-0 space-y-3 md:col-span-2">
        <h3 className="text-sm font-medium">Table</h3>
        <Card className="py-0">
          <DataTable
            loading
            label="Loading example"
            loadingLabel="Loading table example"
            loadingRows={3}
            columns={columns}
            rows={[]}
          />
        </Card>
      </div>
      <div className="space-y-3">
        <h3 className="text-sm font-medium">Card</h3>
        <CardSkeleton label="Loading card example" />
      </div>
      <div className="space-y-3">
        <h3 className="text-sm font-medium">Form</h3>
        <FormSkeleton label="Loading form example" fields={2} />
      </div>
    </div>
  );
}
