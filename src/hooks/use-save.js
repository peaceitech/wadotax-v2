import { useState } from "react";

/*
 * Runs a change and tracks it. `save` returns the result, or undefined when
 * the change failed and `error` holds the ServiceError.
 */
export function useSave() {
  const [state, setState] = useState({ saving: false, error: null });
  async function save(action) {
    setState({ saving: true, error: null });
    try {
      const result = await action();
      setState({ saving: false, error: null });
      return result;
    } catch (error) {
      setState({ saving: false, error });
    }
  }
  return { ...state, save };
}
