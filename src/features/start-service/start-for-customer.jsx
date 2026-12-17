"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldX } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { FormDialog } from "@/components/shared/form-dialog";
import { FormSkeleton } from "@/components/shared/loading";
import { startHref } from "@/features/staff-shell/navigation";
import { useStaff } from "@/features/staff-shell/staff-context";
import { Created } from "./created";
import { ServiceDialog } from "./service-dialog";
import { defaultVisit } from "./start-form";

// The same steps over a customer's own page, where the customer is known.
export function StartForCustomer({ open, customerId, service = "", onClose }) {
  const { user, can, openPanel } = useStaff();
  const router = useRouter();
  const [visit, setVisit] = useState(defaultVisit);
  const [created, setCreated] = useState(null);

  if (created || !user.data || !can("engagements.create"))
    return (
      <FormDialog open={open} title="New service" onClose={onClose}>
        {created ? (
          <Created engagement={created} level="h3" onLeave={onClose} />
        ) : !user.data ? (
          <FormSkeleton />
        ) : (
          <EmptyState
            icon={ShieldX}
            title="Your role cannot start a service"
            description="Ask reception or a preparer to start it."
          />
        )}
      </FormDialog>
    );
  return (
    <ServiceDialog
      open={open}
      customerId={customerId}
      service={service}
      visit={visit}
      onVisit={(changes) => setVisit({ ...visit, ...changes })}
      backLabel="Cancel"
      onClose={onClose}
      onChange={() => {
        onClose();
        router.push(startHref({ service }));
      }}
      onSwitch={(id, next) =>
        openPanel({ kind: "start", customerId: id, service: next })
      }
      onDone={setCreated}
    />
  );
}
