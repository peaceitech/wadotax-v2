/*
 * Saves one intake while it is being answered. It lives outside React, so that
 * a save which is still running finishes when the page closes, and its result
 * can only ever reach the case it belongs to.
 *
 * Changes are saved shortly after the last one, one request at a time. When a
 * save fails, the answers stay here in memory, and only in memory: never in
 * the browser's storage.
 *
 * status: "saved", "pending", "saving", "failed" (try again) or "refused"
 * (another try cannot help: someone else changed the intake, or the person
 * may not save it).
 */
const SAVE_AFTER = 700;
const final = ["stale_record", "conflict", "forbidden", "not_found"];
let count = 0;

export function createDraft(record, saveDraft, delay = SAVE_AFTER) {
  const { engagementId, definitionVersion } = record;
  let { version } = record;
  let state = {
    answers: record.answers,
    step: record.step,
    status: "saved",
    error: null,
    savedOnce: Boolean(record.savedAt),
  };
  const listeners = new Set();
  let timer = null;
  let running = null;
  let dirty = false;
  // A request whose answer never came. The same one is sent again with its
  // key, so that a save which did arrive is not mistaken for someone else's.
  let unanswered = null;

  function set(changes) {
    state = { ...state, ...changes };
    for (const listener of listeners) listener();
  }

  async function send() {
    set({ status: "saving", error: null });
    try {
      do {
        const request = unanswered ?? {
          input: {
            engagementId,
            definitionVersion,
            version,
            step: state.step,
            answers: state.answers,
          },
          options: { idempotencyKey: `draft-${Date.now()}-${(count += 1)}` },
        };
        if (!unanswered) dirty = false;
        unanswered = request;
        ({ version } = await saveDraft(request.input, request.options));
        unanswered = null;
      } while (dirty);
      set({ status: "saved", savedOnce: true });
      return true;
    } catch (error) {
      dirty = true;
      const refused = final.includes(error.code);
      if (refused || error.code === "validation_failed") unanswered = null;
      set({ status: refused ? "refused" : "failed", error });
      return false;
    }
  }

  const draft = {
    engagementId,
    getState: () => state,
    getVersion: () => version,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    isDirty: () => dirty || Boolean(running),
    // `wait` keeps an answer that is not valid yet from being sent.
    change(changes, { wait = false } = {}) {
      dirty = true;
      clearTimeout(timer);
      set({
        ...changes,
        ...(state.status !== "refused" && { status: "pending" }),
      });
      if (!wait && state.status !== "refused")
        timer = setTimeout(draft.flush, delay);
    },
    // Saves now. Resolves to true when everything is stored.
    async flush() {
      clearTimeout(timer);
      if (running) await running;
      if (!dirty) return true;
      if (state.status === "refused") return false;
      running ??= send().finally(() => {
        running = null;
      });
      return running;
    },
  };
  return draft;
}

// Drafts with answers that are not stored yet, by engagement.
const open = new Map();

export function openDraft(record, saveDraft) {
  const kept = open.get(record.engagementId);
  // It may hold answers that could not be saved earlier in this tab. Someone
  // else may have saved since, and their version wins.
  if (
    kept?.getVersion() === record.version &&
    kept.getState().status !== "refused"
  )
    return kept;
  const draft = createDraft(record, saveDraft);
  open.set(record.engagementId, draft);
  return draft;
}

// Finishes what is left of a draft before its intake is loaded again.
export const settleDraft = (engagementId) => open.get(engagementId)?.flush();
