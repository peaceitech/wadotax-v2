import { useEffect, useState, useSyncExternalStore } from "react";
import { openDraft } from "./draft-store";

/*
 * The draft of one intake for a screen. Leaving the page saves what is left
 * and then calls `onLeave`, so that other screens can show it. Closing the
 * tab with unsaved answers asks first.
 */
export function useDraft(record, saveDraft, onLeave) {
  const [draft] = useState(() => openDraft(record, saveDraft));
  const state = useSyncExternalStore(
    draft.subscribe,
    draft.getState,
    draft.getState,
  );

  useEffect(() => {
    const started = draft.getVersion();
    function warn(event) {
      if (draft.isDirty()) event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      draft.flush().then(() => {
        if (draft.getVersion() !== started) onLeave?.();
      });
    };
  }, [draft, onLeave]);

  return { draft, ...state };
}
