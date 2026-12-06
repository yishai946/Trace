import { SOS_TRACK_MAX_POINTS, type SosTrackPoint } from '@trace/schemas';
import { TRACK_MAX_ACCURACY_METERS } from '@trace/geo';
import { database, serialized } from '../outbox/database';
import type { Fix } from '../tracking/trackPoints';

/** The route is only for an SOS, so the last hours of search are enough; older points are neither sent nor kept. */
export const ROUTE_KEEP_MILLISECONDS = 6 * 60 * 60 * 1000;

interface RouteRow {
  recorded_at: number;
  lng: number;
  lat: number;
}

/** Keeps the fixes taken while searching on this device only (decision 103): the server stores covered hexes, not routes. */
export async function appendRoute(missionId: string, fixes: Fix[]): Promise<void> {
  if (fixes.length === 0) return;
  const db = await database();
  await serialized(() =>
    db.withTransactionAsync(async () => {
      for (const fix of fixes) {
        await db.runAsync(
          'INSERT OR IGNORE INTO route_points (mission_id, recorded_at, lng, lat, accuracy) VALUES (?, ?, ?, ?, ?)',
          missionId,
          fix.timestamp,
          fix.coords.longitude,
          fix.coords.latitude,
          fix.coords.accuracy,
        );
      }
      await db.runAsync('DELETE FROM route_points WHERE recorded_at < ?', Date.now() - ROUTE_KEEP_MILLISECONDS);
    }),
  );
}

/** Forgets the kept route: on sign out, when leaving the mission and when the activity ends. */
export async function clearRoutes(): Promise<void> {
  const db = await database();
  await serialized(() => db.runAsync('DELETE FROM route_points'));
}

/** At most `max` points, spread evenly, always with the first and the newest: the newest matter most to rescuers. */
export function thin<T>(points: readonly T[], max: number): T[] {
  if (points.length <= max) return [...points];
  const picked = new Set<number>();
  for (let i = 0; i < max; i += 1) picked.add(Math.round((i * (points.length - 1)) / (max - 1)));
  return points.filter((_, i) => picked.has(i));
}

/**
 * The mission's route of the last hours for an SOS, without fixes too coarse to place a step (decision 103's accuracy
 * limit). Jumps and gaps are kept: Command breaks the line where time between points is long.
 */
export async function routeForSos(missionId: string): Promise<SosTrackPoint[]> {
  const db = await database();
  const rows = await db.getAllAsync<RouteRow>(
    `SELECT recorded_at, lng, lat FROM route_points
     WHERE mission_id = ? AND recorded_at >= ? AND (accuracy IS NULL OR accuracy <= ?)
     ORDER BY recorded_at`,
    missionId,
    Date.now() - ROUTE_KEEP_MILLISECONDS,
    TRACK_MAX_ACCURACY_METERS,
  );
  return thin(rows, SOS_TRACK_MAX_POINTS).map((row) => ({
    position: [row.lng, row.lat],
    recordedAt: new Date(row.recorded_at).toISOString(),
  }));
}
