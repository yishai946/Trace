import { useEffect, useMemo, useState } from 'react';
import type { ProbabilityInfo } from '../info';

/** A calculation takes seconds; one that is still going after this is treated as stuck. */
export const STUCK_AFTER_MS = 2 * 60 * 1000;

/** Stops showing a calculation that does not end, and says the map is not up to date instead. */
export function useStuckUpdate(info: ProbabilityInfo): ProbabilityInfo {
  const [stuck, setStuck] = useState(false);
  // Adjusted while rendering, so the next calculation does not start out as stuck.
  if (!info.updating && stuck) setStuck(false);
  useEffect(() => {
    if (!info.updating) return;
    const timer = setTimeout(() => setStuck(true), STUCK_AFTER_MS);
    return () => clearTimeout(timer);
  }, [info.updating]);
  return useMemo(() => {
    if (!info.updating || !stuck) return info;
    return { ...info, updating: false, notices: [...info.notices, { kind: 'warning', text: 'המפה לא עדכנית.' }] };
  }, [info, stuck]);
}
