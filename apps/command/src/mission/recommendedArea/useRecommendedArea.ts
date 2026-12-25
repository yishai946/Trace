import type { ProbabilityMap } from '@trace/schemas';
import { useMemo, useState } from 'react';
import { recommendedLevels, recommendedPieces } from '.';

const DEFAULT_LEVEL = 0.5;

/**
 * The "create a search area from the recommended area" flow (UC-C25): which Containment level, which piece of it, and
 * the pieces themselves. Closed until the commander opens it from the "+" menu.
 */
export function useRecommendedArea(map: ProbabilityMap | null | undefined) {
  const [state, setState] = useState<{ level: number; index: number } | null>(null);
  const levels = useMemo(() => recommendedLevels(map), [map]);
  // The level asked for may be one the map no longer reaches: the nearest below it, else the lowest.
  const level = state ? (levels.includes(state.level) ? state.level : (levels[0] ?? state.level)) : null;
  const pieces = useMemo(() => (map && level !== null ? recommendedPieces(map, level) : []), [map, level]);
  const index = Math.min(state?.index ?? 0, Math.max(0, pieces.length - 1));
  return {
    open: state !== null,
    levels,
    level,
    pieces,
    index,
    piece: pieces[index] ?? null,
    start: () =>
      setState({ level: levels.includes(DEFAULT_LEVEL) ? DEFAULT_LEVEL : (levels[0] ?? DEFAULT_LEVEL), index: 0 }),
    close: () => setState(null),
    setLevel: (next: number) => setState({ level: next, index: 0 }),
    setIndex: (next: number) => setState((s) => (s ? { ...s, index: next } : s)),
  };
}
