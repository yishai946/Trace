import type { SosTrackPoint } from '@trace/schemas';
import { SOS_TRACK_MAX_POINTS } from '@trace/schemas';
import { filterTrack, type LngLat } from '@trace/geo';
import { database, serialized } from '../outbox/database';
import type { Fix } from '../tracking/trackPoints';

/** The route is only for an SOS, so a few hours of search are enough; older points are dropped. */
const KEEP_MILLISECONDS = 6 * 60 * 60 * 1000;

interface RouteRow {
  recorded_at: number;
  lng: number;
  lat: number;
  accuracy: number | null;
}

/** Keeps the fixes taken while searching on this device only (decision 103): the server stores covered hexes, not routes. */
export async function appendRoute(missionId: string, fixes: Fix[]): Promise<void> {
  if (fixes.length === 0) return;
  const db = await database();
  const oldest = Date.now() - KEEP_MILLISECONDS;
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
      await db.runAsync('DELETE FROM route_points WHERE recorded_at < ?', oldest);
    }),
  );
}

/** Forgets a mission's route when the searcher's activity ends. */
export async function clearRoute(missionId: string): Promise<void> {
  const db = await database();
  await serialized(() => db.runAsync('DELETE FROM route_points WHERE mission_id = ?', missionId));
}

const lngLat = (row: RouteRow): LngLat => [row.lng, row.lat];

/** The mission's route for an SOS: filtered like the server does, and thinned to what the SOS can carry. */
export async function routeForSos(missionId: string): Promise<SosTrackPoint[]> {
  const db = await database();
  const rows = await db.getAllAsync<RouteRow>(
    'SELECT recorded_at, lng, lat, accuracy FROM route_points WHERE mission_id = ? ORDER BY recorded_at',
    missionId,
  );
  const samples = rows.map((row) => ({
    position: lngLat(row),
    recordedAt: row.recorded_at,
    accuracy: row.accuracy,
  }));
  const kept = filterTrack(samples).flat();
  const step = Math.ceil(kept.length / SOS_TRACK_MAX_POINTS) || 1;
  return kept
    .filter((_, i) => i % step === 0)
    .slice(-SOS_TRACK_MAX_POINTS)
    .map(({ position, recordedAt }) => ({ position, recordedAt: new Date(recordedAt).toISOString() }));
}
