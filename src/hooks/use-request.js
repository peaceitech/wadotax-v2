import { useEffect, useRef, useState } from "react";
import { isAbort } from "@/services/errors";

const isEmpty = (data) => Array.isArray(data?.items) && data.items.length === 0;

/*
 * Loads data from a service and tracks its state.
 *
 *   const { status, data, error, reload } = useRequest(
 *     (signal) => engagements.list({ search }, { signal }),
 *     search, // load again when this text changes
 *   );
 *
 * status: "loading", "success", "empty" (a list without records) or "error".
 * Data stays available during reload(), so lists do not flash. It is cleared
 * when the key changes, so one customer's data never shows under another.
 * Include the record's ID in the key. For a list that staff are filtering, pass
 * { keepPrevious: true } to keep showing the old rows until the new ones come.
 * A response that arrives after a newer request is ignored.
 */
export function useRequest(load, key = "", { keepPrevious = false } = {}) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ id: null, key: null });
  const id = `${key}#${attempt}`;

  const latestLoad = useRef(load);
  useEffect(() => {
    latestLoad.current = load;
  });

  useEffect(() => {
    const controller = new AbortController();
    const settle = (values) => {
      if (!controller.signal.aborted)
        setResult((previous) => ({
          data:
            keepPrevious || previous.key === key ? previous.data : undefined,
          ...values,
          id,
          key,
        }));
    };
    latestLoad.current(controller.signal).then(
      (data) => settle({ data, error: null }),
      (error) => {
        if (!isAbort(error)) settle({ error });
      },
    );
    return () => controller.abort();
  }, [id, key, keepPrevious]);

  const status =
    result.id !== id
      ? "loading"
      : result.error
        ? "error"
        : isEmpty(result.data)
          ? "empty"
          : "success";

  return {
    status,
    data: keepPrevious || result.key === key ? result.data : undefined,
    error: status === "error" ? result.error : null,
    reload: () => setAttempt((current) => current + 1),
  };
}
