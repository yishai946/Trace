import { useEffect, useState } from 'react';

/** How long a map that has just arrived is still pointed out. */
export const ARRIVAL_MS = 2000;

/** True for a moment after the drawn version is replaced by another; not for the first one. */
export function useNewVersion(version: number | null): boolean {
  const [seen, setSeen] = useState(version);
  const [arrived, setArrived] = useState(false);
  if (version !== seen) {
    setSeen(version);
    if (seen !== null && version !== null) setArrived(true);
  }
  useEffect(() => {
    if (!arrived) return;
    const timer = setTimeout(() => setArrived(false), ARRIVAL_MS);
    return () => clearTimeout(timer);
  }, [arrived, seen]);
  return arrived;
}
