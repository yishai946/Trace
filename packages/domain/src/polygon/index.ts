/** Polygon lifecycle (State and Rules Reference §3). Coverage is a separate value and never sets the status. */
export const POLYGON_STATUSES = ['unassigned', 'active', 'completed'] as const;
export type PolygonStatus = (typeof POLYGON_STATUSES)[number];

/** The statuses a commander sets by hand: Completed at any Coverage, and back to Active (decisions 56, 57, 90). */
export type SettablePolygonStatus = Extract<PolygonStatus, 'active' | 'completed'>;

/**
 * What a manual status change does. `unchanged`: the polygon is already there (asking twice is harmless). `refused`:
 * Active is only a way back from Completed; Unassigned becomes Active when a searcher is assigned. Otherwise `allowed`.
 */
export function polygonStatusChange(
  current: PolygonStatus,
  target: SettablePolygonStatus,
): 'unchanged' | 'allowed' | 'refused' {
  if (current === target) return 'unchanged';
  if (target === 'active' && current !== 'completed') return 'refused';
  return 'allowed';
}

/**
 * The status to show for a polygon. The stored status can lag (it stays Active after Completed is undone or after the
 * last searcher leaves), so Completed is kept and the rest follows the assignment: Active with someone assigned.
 */
export function polygonDisplayStatus(status: PolygonStatus, assignedCount: number): PolygonStatus {
  if (status === 'completed') return 'completed';
  return assignedCount > 0 ? 'active' : 'unassigned';
}

/**
 * When a saved area is called "less relevant" after the probability map changed (decision 134, follow-up). These
 * numbers are our estimate; they live only here.
 */
export const STALE_AREA = {
  /** The area holds at most this share of the probability it held when it was drawn. */
  keptShare: 0.5,
  /** And free ground of the same size holds at least this many times what the area holds now. */
  betterGround: 2,
  /** An area that held less than this when drawn was never chosen for its probability: it is left alone. */
  minAtCreation: 0.01,
} as const;

/** Each value is a probability between 0 and 1. */
export function isStaleArea({
  atCreation,
  now,
  bestFree,
}: {
  atCreation: number;
  now: number;
  bestFree: number;
}): boolean {
  return (
    atCreation >= STALE_AREA.minAtCreation &&
    now <= atCreation * STALE_AREA.keptShare &&
    bestFree > 0 &&
    bestFree >= now * STALE_AREA.betterGround
  );
}
