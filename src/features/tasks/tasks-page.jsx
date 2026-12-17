"use client";

import Link from "next/link";
import {
  BellRing,
  Check,
  Circle,
  CircleCheck,
  ListTodo,
  MessageSquareText,
  PenLine,
  Plus,
  RotateCcw,
} from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import { Pager } from "@/components/shared/pager";
import { SearchInput } from "@/components/shared/search-input";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { inboxHref } from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { DueDate } from "@/features/work-queue/due-date";
import { useDebounced } from "@/hooks/use-debounced";
import { useListState } from "@/hooks/use-list-state";
import { usePagedList } from "@/hooks/use-paged-list";
import { useSave } from "@/hooks/use-save";
import { taskViews } from "@/lib/constants";
import {
  getWorkLabel,
  priorityLabels,
  taskSourceLabels,
  taskViewLabels,
} from "@/lib/labels";
import { followUps } from "@/services";
import { useStaffOptions } from "./case-choice";
import { getTaskHref } from "./task-links";
import styles from "./tasks.module.css";

const ALL = "all";
const emptyText = {
  open: "Everything is done. New tasks appear here.",
  today: "Nothing is due today.",
  overdue: "Nothing is late.",
  done: "Finished tasks appear here.",
  reminders: "No staff reminder is due.",
};

// Every staff task in one list, whatever work it came from.
export function TasksPage() {
  const { revision, openPanel, can } = useStaff();
  const [{ view, owner, search, pages }, change] = useListState("tasks", {
    view: "open",
    owner: ALL,
    search: "",
    pages: null,
  });
  const term = useDebounced(search.trim());
  const { data, error, reload, updating, pager } = usePagedList(
    followUps.list,
    {
      view,
      search: term,
      limit: 15,
      ...(owner !== ALL && { ownerId: owner }),
    },
    { pages, setPages: (next) => change({ pages: next }), revision },
  );
  const staff = [{ value: ALL, label: "All staff" }, ...useStaffOptions()];
  const due = data?.viewCounts.reminders;
  return (
    <>
      <PageHeader
        title="Tasks & follow-ups"
        detail="The next action for each customer."
        back={null}
        start={false}
      >
        {can("follow_ups.manage") && (
          <Button onClick={() => openPanel({ kind: "task" })}>
            <Plus data-icon="inline-start" />
            New task
          </Button>
        )}
      </PageHeader>
      {due > 0 && view !== "reminders" && (
        <div className={styles.banner}>
          <BellRing aria-hidden="true" />
          <span>
            {due} staff {due === 1 ? "reminder" : "reminders"} due
          </span>
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto text-info"
            onClick={() => change({ view: "reminders" })}
          >
            View reminders
          </Button>
        </div>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="-mx-1 max-w-full overflow-x-auto p-1">
          <SegmentedControl
            label="Show"
            value={view}
            onChange={(next) => change({ view: next })}
            className="whitespace-nowrap"
            options={taskViews.map((value) => ({
              value,
              label: data
                ? `${taskViewLabels[value]} ${data.viewCounts[value]}`
                : taskViewLabels[value],
            }))}
          />
        </div>
        <SearchInput
          label="Search tasks"
          placeholder="Search tasks or customers"
          className="min-w-0 flex-1 basis-44 min-[811px]:ml-auto min-[811px]:max-w-[280px]"
          value={search}
          onChange={(event) => change({ search: event.target.value })}
        />
        <Select
          items={staff}
          value={owner}
          onValueChange={(value) => change({ owner: value })}
        >
          <SelectTrigger aria-label="Assigned to" className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {staff.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {error ? (
        <ErrorNotice error={error} onRetry={reload} />
      ) : !data ? (
        <CardSkeleton label="Loading tasks" />
      ) : (
        <div className={styles.panel} data-updating={updating}>
          {data.items.length ? (
            <ul aria-label="Tasks">
              {data.items.map((task) => (
                <Task key={task.id} task={task} />
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={ListTodo}
              title="No tasks here"
              description={emptyText[view]}
            />
          )}
          <Pager {...pager} />
        </div>
      )}
    </>
  );
}

function Task({ task }) {
  const { refresh, notify, openPanel } = useStaff();
  const { saving, error, save } = useSave();
  const { id, version, customer, engagement, source } = task;
  const done = task.status === "done";
  async function toggle() {
    const saved = await save((options) =>
      followUps[done ? "reopen" : "complete"]({ id, version }, options),
    );
    if (!saved) return;
    refresh();
    notify(done ? "Task reopened" : "Task completed");
  }
  return (
    <li className={styles.task} data-done={done}>
      {task.mayComplete || task.mayReopen ? (
        <Button
          size="icon"
          variant="ghost"
          title={done ? "Reopen" : "Complete"}
          aria-label={`${done ? "Reopen" : "Complete"}: ${task.task}, ${customer.displayName}`}
          loading={saving}
          onClick={toggle}
          className="group/tick"
        >
          {done ? (
            <RotateCcw />
          ) : (
            <>
              <Circle className="size-5 group-hover/tick:hidden" />
              <Check className="hidden size-5 group-hover/tick:block" />
            </>
          )}
        </Button>
      ) : (
        <span
          className={styles.mark}
          title={done ? "Done" : "Ends when the work itself is finished"}
        >
          {done ? (
            <CircleCheck aria-hidden="true" />
          ) : (
            <Circle aria-hidden="true" />
          )}
        </span>
      )}
      <div className={styles.name}>
        <Link href={getTaskHref(task)}>{task.task}</Link>
        <small>
          {customer.displayName}
          {engagement &&
            ` · ${getWorkLabel(engagement)} · ${engagement.reference}`}
        </small>
      </div>
      <div className={styles.tags}>
        <Badge variant="secondary">{taskSourceLabels[source]}</Badge>
        {task.priority === "urgent" && (
          <Badge variant="destructive" dot>
            {priorityLabels.urgent}
          </Badge>
        )}
      </div>
      <div className={styles.owner}>
        {task.ownerName ?? "Whole team"}
        <small>
          {done ? "Done" : <DueDate dueOn={task.dueOn} prefix="Due" />}
        </small>
      </div>
      <div className={styles.links}>
        <ButtonLink
          size="icon"
          variant="ghost"
          aria-label={`Open conversation with ${customer.displayName}`}
          href={inboxHref(customer.id, task.engagementId)}
        >
          <MessageSquareText />
        </ButtonLink>
        {task.mayEdit && (
          <Button
            size="icon"
            variant="ghost"
            aria-label={`Edit: ${task.task}, ${customer.displayName}`}
            onClick={() => openPanel({ kind: "task", task })}
          >
            <PenLine />
          </Button>
        )}
      </div>
      {error && <ErrorNotice error={error} className={styles.error} />}
    </li>
  );
}
