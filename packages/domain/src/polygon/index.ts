/** Polygon lifecycle (State and Rules Reference §3). Coverage is a separate value and never sets the status. */
export const POLYGON_STATUSES = ['unassigned', 'active', 'completed'] as const;
export type PolygonStatus = (typeof POLYGON_STATUSES)[number];

/** The name a new polygon gets until the commander renames it. */
const DEFAULT_NAME = /^פוליגון (\d+)$/;

/**
 * The default name for a new polygon: "פוליגון N", one past the highest N among the mission's polygons. Deleted
 * polygons count too, so history and reports never show two different polygons under one default name.
 */
export function nextPolygonName(names: Iterable<string>): string {
  let highest = 0;
  for (const name of names) {
    const match = DEFAULT_NAME.exec(name);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  return `פוליגון ${highest + 1}`;
}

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
