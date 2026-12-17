import { useRef, useState } from "react";

let count = 0;

/*
 * Runs a change and tracks it. `save` returns the result, or undefined when
 * the change failed and `error` holds the ServiceError.
 *
 *   await save((options) => notes.create({ customerId, body }, options));
 *
 * Pass `options` on when creating a record. It holds one key until the save
 * succeeds, so that a retry cannot create the record twice. A second call
 * while the first is running does nothing.
 */
export function useSave() {
  const [state, setState] = useState({ saving: false, error: null });
  const running = useRef(false);
  const key = useRef(null);
  async function save(action) {
    if (running.current) return;
    running.current = true;
    key.current ??= `${Date.now()}-${(count += 1)}`;
    setState({ saving: true, error: null });
    try {
      const result = await action({ idempotencyKey: key.current });
      key.current = null;
      setState({ saving: false, error: null });
      return result;
    } catch (error) {
      setState({ saving: false, error });
    } finally {
      running.current = false;
    }
  }
  return { ...state, save };
}
