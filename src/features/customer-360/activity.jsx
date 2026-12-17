"use client";

import { useRef, useState } from "react";
import { Check, Plus } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field } from "@/components/shared/field";
import {
  Entry,
  EntryNote,
  Loaded,
  Section,
  SectionAction,
} from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { formatMoment } from "@/lib/dates";
import { activity, notes } from "@/services";
import { describeActivity } from "./activity-text";
import { RelatedWork, useRelatedWork } from "./related-work";

const FIRST = 8;
const ALL = 100;

export function Activity({ customer, openWork, surface, act, close }) {
  const { revision, can } = useStaff();
  const [limit, setLimit] = useState(FIRST);
  const request = useRequest(
    (signal) => activity.list({ customerId: customer.id, limit }, { signal }),
    `${customer.id} ${limit} ${revision}`,
    { keepPrevious: true },
  );
  const add = useRef(null);
  const writing = surface?.name === "note";
  const finish = () => {
    close();
    add.current?.focus();
  };
  return (
    <Section
      title="Activity"
      action={
        can("notes.create") && (
          <SectionAction
            ref={add}
            aria-expanded={writing}
            onClick={() => (writing ? close() : act("note"))}
          >
            <Plus data-icon="inline-start" />
            Add note
          </SectionAction>
        )
      }
    >
      {writing && (
        <NoteForm customer={customer} openWork={openWork} onDone={finish} />
      )}
      <Loaded request={request} label="Loading activity">
        {({ items, nextCursor, totalCount }) =>
          items.length ? (
            <>
              <ul>
                {items.map((item, index) => {
                  const { icon, title, body, source } = describeActivity(item);
                  return (
                    <Entry
                      key={item.id}
                      icon={icon}
                      tone={index % 2 ? "green" : "blue"}
                      title={title}
                      detail={
                        <>
                          {body && <span className="block">{body}</span>}
                          {source}
                        </>
                      }
                      end={
                        <span className="text-muted-foreground">
                          {formatMoment(item.occurredAt)}
                        </span>
                      }
                    />
                  );
                })}
              </ul>
              {nextCursor && limit < ALL && (
                <div className="border-t py-1 text-center">
                  <SectionAction onClick={() => setLimit(ALL)}>
                    Show all {totalCount}
                  </SectionAction>
                </div>
              )}
              {nextCursor && limit === ALL && (
                <EntryNote>Showing the latest {ALL} entries.</EntryNote>
              )}
            </>
          ) : (
            <EntryNote>No entries yet for this customer.</EntryNote>
          )
        }
      </Loaded>
    </Section>
  );
}

const focusFirst = (form) => form?.querySelector("textarea").focus();

// An internal note. The customer never sees it.
function NoteForm({ customer, openWork, onDone }) {
  const { refresh, notify } = useStaff();
  const { saving, error, save } = useSave();
  const [body, setBody] = useState("");
  const related = useRelatedWork(openWork);

  async function submit(event) {
    event.preventDefault();
    const { engagementId } = related;
    const saved = await save((options) =>
      notes.create({ customerId: customer.id, engagementId, body }, options),
    );
    if (!saved) return;
    refresh();
    onDone();
    notify("Note saved");
  }

  return (
    <form
      ref={focusFirst}
      onSubmit={submit}
      noValidate
      className="mb-3.5 space-y-3 rounded-xl bg-soft p-3.5"
    >
      <Field label="Staff note" error={error?.fields.body}>
        {(control) => (
          <Textarea
            {...control}
            maxLength={500}
            placeholder="Never enter a SIN or password"
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
        )}
      </Field>
      <RelatedWork {...related} />
      {error && <ErrorNotice error={error} />}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          loading={saving}
          disabled={!body.trim()}
        >
          <Check data-icon="inline-start" />
          Save note
        </Button>
      </div>
    </form>
  );
}
