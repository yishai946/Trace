import { useState } from 'react';
import { readIds, writeIds } from '.';

const none: ReadonlySet<string> = new Set();

/** The stored ids of the open mission and a way to add to them; a different mission reads its own. */
export function useStoredIds(name: string, missionId: string | undefined) {
  const [state, setState] = useState(() => ({ missionId, ids: missionId ? readIds(name, missionId) : none }));
  const current = state.missionId === missionId;
  // A different mission reads its own record: state adjusted while rendering, before anything is shown from the old one.
  if (!current) setState({ missionId, ids: missionId ? readIds(name, missionId) : none });

  return {
    ready: true,
    ids: current ? state.ids : none,
    add: (added: string[]) => {
      if (!missionId || !current || added.every((id) => state.ids.has(id))) return;
      const ids = new Set([...state.ids, ...added]);
      writeIds(name, missionId, ids);
      setState({ missionId, ids });
    },
  };
}
