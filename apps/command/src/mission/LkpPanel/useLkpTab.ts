import { useState } from 'react';

const tabOf = (selected: string | null, points: readonly { id: string }[]) =>
  selected && selected !== 'lkp' && !points.some((p) => p.id === selected) ? 'sightings' : 'current';

/** The open tab of the LKP panel: a point chosen on the map or in a list opens the tab that holds it. */
export function useLkpTab(selected: string | null, points: readonly { id: string }[] = []) {
  const [tab, setTab] = useState(() => tabOf(selected, points));
  const [seen, setSeen] = useState(selected);
  if (selected !== seen) {
    setSeen(selected);
    if (selected) setTab(tabOf(selected, points));
  }
  return [tab, setTab] as const;
}
