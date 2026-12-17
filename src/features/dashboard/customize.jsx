"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, Check, Eye, EyeOff, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { standardLayout } from "@/lib/preferences";
import { getMetric } from "./metrics";
import { SortableList } from "./sortable-list";
import styles from "./customize.module.css";

const sectionLabels = {
  summary: "Summary",
  charts: "Charts",
  queue: "Work queue",
};

// Edits a copy of the layout. Nothing changes until it is saved.
export function Customize({ layout, onSave, onCancel }) {
  const [draft, setDraft] = useState(layout);
  const change = (values) => setDraft({ ...draft, ...values });
  const heading = useRef(null);
  useEffect(() => heading.current.focus(), []);

  return (
    <section
      className={styles.customize}
      aria-labelledby="customize-title"
      onKeyDown={(event) => {
        if (event.key === "Escape") onCancel();
      }}
    >
      <div className={styles.head}>
        <h2 id="customize-title" ref={heading} tabIndex={-1}>
          Customize dashboard
        </h2>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setDraft(standardLayout)}
        >
          <RotateCcw data-icon="inline-start" />
          Reset layout
        </Button>
      </div>
      <p>
        Drag the handles or use the arrows to reorder. Keyboard users can hold
        Alt and press an arrow key on a handle.
      </p>

      <h3>Summary cards</h3>
      <SortableList
        items={draft.metrics}
        onChange={(metrics) => change({ metrics })}
        getLabel={(view) => getMetric(view).label}
        renderItem={(view) => {
          const { icon: Icon, label } = getMetric(view);
          return (
            <>
              <Icon aria-hidden="true" />
              {label}
            </>
          );
        }}
      />

      <h3>Dashboard sections</h3>
      <SortableList
        vertical
        items={draft.sections}
        onChange={(sections) => change({ sections, arranged: true })}
        getLabel={(section) => sectionLabels[section]}
        renderItem={(section) =>
          section === "charts" && !draft.showCharts
            ? "Charts (hidden)"
            : sectionLabels[section]
        }
      />

      <div className={styles.options}>
        <Button
          size="sm"
          variant="outline"
          onClick={() => change({ showCharts: !draft.showCharts })}
        >
          {draft.showCharts ? <EyeOff /> : <Eye />}
          {draft.showCharts ? "Hide charts" : "Show charts"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!draft.showCharts}
          onClick={() => change({ accessFirst: !draft.accessFirst })}
        >
          <ArrowLeftRight />
          {draft.accessFirst ? "Trend first" : "Service access first"}
        </Button>
      </div>
      <div className={styles.save}>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={() => onSave(draft)}>
          <Check data-icon="inline-start" />
          Save layout
        </Button>
      </div>
    </section>
  );
}
