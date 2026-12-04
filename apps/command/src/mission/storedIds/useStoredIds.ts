import { useEffect, useRef, useState } from 'react';
import { readIds, writeIds } from '.';

const none: ReadonlySet<string> = new Set();

/**
 * The stored ids of the open mission and a way to add to them; a different mission reads its own. Adds are functional
 * updates, so two in one tick both stay.
 */
export function useStoredIds(name: string, missionId: string | undefined) {
  const [state, setState] = useState(() => ({ missionId, ids: missionId ? readIds(name, missionId) : none }));
  const current = state.missionId === missionId;
  // A different mission reads its own record: state adjusted while rendering, before anything is shown from the old one.
  if (!current) setState({ missionId, ids: missionId ? readIds(name, missionId) : none });

  // Only what an add changed is written: the record just read is already stored.
  const written = useRef(state.ids);
  useEffect(() => {
    if (state.ids === written.current) return;
    written.current = state.ids;
    if (state.missionId) writeIds(name, state.missionId, state.ids);
  }, [name, state]);

  return {
    ids: current ? state.ids : none,
    add: (added: string[]) =>
      setState((prev) =>
        prev.missionId !== missionId || added.every((id) => prev.ids.has(id))
          ? prev
          : { missionId, ids: new Set([...prev.ids, ...added]) },
      ),
  };
}
