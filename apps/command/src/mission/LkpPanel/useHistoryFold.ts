import { useState } from 'react';

/** Whether the earlier points are unfolded: choosing one of them on the map unfolds the history that holds it. */
export function useHistoryFold(history: readonly { id: string }[], selectedId: string | null) {
  const picked = history.some((p) => p.id === selectedId) ? selectedId : null;
  const [open, setOpen] = useState(picked !== null);
  const [seen, setSeen] = useState(picked);
  if (picked !== seen) {
    setSeen(picked);
    if (picked !== null) setOpen(true);
  }
  return [open, setOpen] as const;
}
