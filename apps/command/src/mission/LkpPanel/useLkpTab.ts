import { useState } from 'react';

const tabOf = (selected: string | null) => (selected && selected !== 'lkp' ? 'sightings' : 'current');

/** The open tab of the LKP panel: a point chosen on the map or in a list opens the tab that holds it. */
export function useLkpTab(selected: string | null) {
  const [tab, setTab] = useState(() => tabOf(selected));
  const [seen, setSeen] = useState(selected);
  if (selected !== seen) {
    setSeen(selected);
    if (selected) setTab(tabOf(selected));
  }
  return [tab, setTab] as const;
}
