"use client";

import { ArrowRight, FolderSearch } from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import { Card } from "@/components/ui/card";
import {
  customerHref,
  documentsHref,
  engagementHref,
  getBack,
} from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { customers, engagements } from "@/services";
import { DocumentActions, RoleNotice } from "./documents-page";
import { Documents } from "./documents";
import { FileEntries } from "./file-entries";
import { describeCase } from "./parts";
import { Releases } from "./releases";

// The folder of one case: its own checklist and its own files.
export function FolderPage({ engagementId }) {
  return <Folder key={engagementId} engagementId={engagementId} />;
}

function Folder({ engagementId }) {
  const { revision, previousHref } = useStaff();
  const { data, error, reload } = useRequest(
    async (signal) => {
      const engagement = await engagements.get(
        { id: engagementId },
        { signal },
      );
      const customer = await customers.get(
        { id: engagement.customer.id },
        { signal },
      );
      return { engagement, customer };
    },
    `${engagementId} ${revision}`,
    { keepPrevious: true },
  );
  const back = getBack(previousHref, {
    href: documentsHref("folders"),
    label: "Back to folders",
  });
  if (error || !data)
    return (
      <>
        <PageHeader
          title="Folder"
          detail={
            error ? "This folder could not be opened." : "Opening the folder"
          }
          back={back}
          start={false}
        />
        {error?.code === "not_found" ? (
          <Card>
            <EmptyState
              icon={FolderSearch}
              title="Folder not found"
              description="This address does not match a case."
            />
          </Card>
        ) : error ? (
          <ErrorNotice error={error} onRetry={reload} />
        ) : (
          <CardSkeleton label="Loading folder" />
        )}
      </>
    );
  const { engagement, customer } = data;
  return (
    <>
      <PageHeader
        title={customer.displayName}
        detail={`${customer.reference} · ${describeCase(engagement)}`}
        back={back}
        start={false}
      >
        {!engagement.closedAt && (
          <DocumentActions engagementId={engagement.id} />
        )}
      </PageHeader>
      <RoleNotice />
      <div className="grid items-start gap-4 min-[1080px]:grid-cols-2 min-[1080px]:gap-[18px]">
        <Documents customer={customer} engagementId={engagement.id} />
        <div className="min-w-0 space-y-4">
          <FileEntries engagementId={engagement.id} />
          <Releases engagementId={engagement.id} />
          <div className="flex flex-wrap gap-2.5">
            <ButtonLink variant="outline" href={engagementHref(engagement.id)}>
              Open case
              <ArrowRight data-icon="inline-end" />
            </ButtonLink>
            <ButtonLink
              variant="outline"
              href={customerHref(customer.id, "documents")}
            >
              Customer 360
              <ArrowRight data-icon="inline-end" />
            </ButtonLink>
          </div>
        </div>
      </div>
    </>
  );
}
