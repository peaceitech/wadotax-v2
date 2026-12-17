import { useState } from "react";

// Unsent text, by customer, case and channel. In memory only, because it can
// be about a person. A refresh forgets it.
const drafts = new Map();
const empty = { subject: "", body: "" };

// Give the component a key with the same parts, so that it starts again for
// another customer, case or channel.
export function useDraft(key) {
  const [draft, setDraft] = useState(() => drafts.get(key) ?? empty);
  const change = (values) => {
    const next = { ...draft, ...values };
    if (next.subject || next.body) drafts.set(key, next);
    else drafts.delete(key);
    setDraft(next);
  };
  return [draft, change];
}
