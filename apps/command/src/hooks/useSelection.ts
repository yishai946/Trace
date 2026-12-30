import { useState } from 'react';

/** The rows marked for a group action. Only ids that are still listed count, so a deleted row leaves the selection. */
export function useSelection(ids: readonly string[]) {
  const [marked, setMarked] = useState<ReadonlySet<string>>(new Set());
  const selected = ids.filter((id) => marked.has(id));
  return {
    selected,
    has: (id: string) => marked.has(id),
    all: ids.length > 0 && selected.length === ids.length,
    toggle: (id: string, on: boolean) =>
      setMarked((prev) => {
        const next = new Set(prev);
        if (on) next.add(id);
        else next.delete(id);
        return next;
      }),
    toggleAll: (on: boolean) => setMarked(new Set(on ? ids : [])),
  };
}

export type Selection = ReturnType<typeof useSelection>;
