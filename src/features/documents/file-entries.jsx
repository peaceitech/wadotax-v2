"use client";

import { ArrowRight } from "lucide-react";
import {
  Entry,
  EntryNote,
  Loaded,
  Section,
  SectionAction,
} from "@/components/shared/section";
import { documentHref } from "@/features/staff-shell/navigation";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { documents } from "@/services";
import { describeCase, FileStatus, formatReceived, sourceIcons } from "./parts";

const LIMIT = 25;

/*
 * Every file of one case, or of one customer. Rejected copies stay in the
 * list. `href` leads to the folder.
 */
export function FileEntries({ engagementId, customerId, href }) {
  const { revision, can } = useStaff();
  const request = useRequest(
    (signal) =>
      documents.list({ engagementId, customerId, limit: LIMIT }, { signal }),
    `${engagementId} ${customerId} ${revision}`,
    { keepPrevious: true },
  );
  return (
    <Section
      title="Files"
      count={request.data?.totalCount}
      action={
        href && (
          <SectionAction href={href}>
            Open folder
            <ArrowRight data-icon="inline-end" />
          </SectionAction>
        )
      }
    >
      <Loaded request={request} label="Loading files">
        {({ items, nextCursor }) =>
          items.length ? (
            <>
              <ul>
                {items.map((file) => (
                  <Entry
                    key={file.id}
                    icon={sourceIcons[file.source]}
                    title={file.fileName}
                    detail={[
                      file.requirementLabel,
                      customerId && describeCase(file.case),
                      formatReceived(file.receivedAt),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    end={<FileStatus status={file.status} />}
                    href={
                      can("documents.review")
                        ? documentHref(file.id)
                        : undefined
                    }
                  />
                ))}
              </ul>
              {nextCursor && (
                <EntryNote>
                  Showing the newest {LIMIT}. Older files are in their folders.
                </EntryNote>
              )}
            </>
          ) : (
            <EntryNote>No files have arrived yet.</EntryNote>
          )
        }
      </Loaded>
    </Section>
  );
}
