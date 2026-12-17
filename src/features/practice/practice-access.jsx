"use client";

import { LockKeyhole } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Loaded } from "@/components/shared/section";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";

// Keep restricted data out of the component tree during role changes.
export function PracticeAccess({
  permission = "practice.manage",
  title,
  children,
}) {
  const { user, can } = useStaff();
  return (
    <Loaded request={user} label="Checking permissions">
      {() =>
        can(permission) ? (
          children
        ) : (
          <>
            <PageHeader title={title} start={false} />
            <EmptyState
              icon={LockKeyhole}
              title="Access denied"
              description="Your role cannot open this page. Contact a business admin if you need access."
            />
          </>
        )
      }
    </Loaded>
  );
}
